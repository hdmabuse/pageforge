import { parseHtmlDocument, serializeHtmlDocument } from './htmlDom'

export interface CssDeclaration {
  property: string
  value: string
  important?: boolean
}

export interface CssRule {
  selector: string
  declarations: CssDeclaration[]
  /** Para regras especiais (@media, @font-face, @keyframes…): texto original preservado. */
  raw?: string
}

let scratchEl: HTMLStyleElement | null = null
let validatorEl: HTMLStyleElement | null = null

function ensureScratch(): HTMLStyleElement | null {
  if (typeof document === 'undefined' || !document.head) return null
  if (!scratchEl || !scratchEl.isConnected) {
    scratchEl = document.createElement('style')
    scratchEl.setAttribute('media', 'not all')
    scratchEl.setAttribute('data-pageforge', 'scratch')
    document.head.appendChild(scratchEl)
  }
  return scratchEl
}

function ensureValidator(): HTMLStyleElement | null {
  if (typeof document === 'undefined' || !document.head) return null
  if (!validatorEl || !validatorEl.isConnected) {
    validatorEl = document.createElement('style')
    validatorEl.setAttribute('media', 'not all')
    validatorEl.setAttribute('data-pageforge', 'validator')
    document.head.appendChild(validatorEl)
  }
  return validatorEl
}

/** Faz o parsing de um texto CSS usando o CSSOM do navegador (via <style> oculto). */
export function parseCssRules(cssText: string): CssRule[] {
  const el = ensureScratch()
  if (!el) return []
  el.textContent = cssText || ''
  const sheet = el.sheet
  if (!sheet) return []
  const rules: CssRule[] = []
  try {
    const list = sheet.cssRules
    for (let i = 0; i < list.length; i++) {
      const rule = list[i]
      if (rule instanceof CSSStyleRule || rule.type === 1) {
        const styleRule = rule as CSSStyleRule
        const declarations: CssDeclaration[] = []
        const style = styleRule.style
        for (let j = 0; j < style.length; j++) {
          const prop = style[j]
          declarations.push({
            property: prop,
            value: style.getPropertyValue(prop).trim(),
            important: style.getPropertyPriority(prop) === 'important'
          })
        }
        rules.push({ selector: styleRule.selectorText, declarations })
      } else {
        rules.push({ selector: rule.cssText.split('{')[0].trim().slice(0, 60), declarations: [], raw: rule.cssText })
      }
    }
  } catch {
    /* CSS inválido: retorna o que foi possível ler */
  }
  return rules
}

export function serializeCssRules(rules: CssRule[]): string {
  return rules
    .map((rule) => {
      if (rule.raw) return rule.raw
      const declarations = rule.declarations
        .filter((d) => d.property.trim() && d.value.trim())
        .map((d) => `  ${d.property.trim()}: ${d.value.trim()}${d.important ? ' !important' : ''};`)
        .join('\n')
      if (!declarations) return `${rule.selector} {\n}`
      return `${rule.selector} {\n${declarations}\n}`
    })
    .join('\n\n')
}

export function formatRuleCss(rule: CssRule): string {
  if (rule.raw) return rule.raw
  return serializeCssRules([rule])
}

export interface StyleSheetInfo {
  rules: CssRule[]
  blockCount: number
  hasStyle: boolean
}

/** Lê as regras do primeiro bloco <style> do documento. */
export function readStyleSheetInfo(html: string): StyleSheetInfo {
  try {
    const doc = parseHtmlDocument(html)
    const styles = Array.from(doc.querySelectorAll('style'))
    if (styles.length === 0) return { rules: [], blockCount: 0, hasStyle: false }
    return {
      rules: parseCssRules(styles[0].textContent ?? ''),
      blockCount: styles.length,
      hasStyle: true
    }
  } catch {
    return { rules: [], blockCount: 0, hasStyle: false }
  }
}

/** Grava as regras no primeiro bloco <style> (criando-o no <head> se necessário). */
export function writeStyleRules(html: string, rules: CssRule[]): string {
  const doc = parseHtmlDocument(html)
  const styles = Array.from(doc.querySelectorAll('style'))
  let styleEl = styles[0]
  if (!styleEl) {
    styleEl = doc.createElement('style')
    styleEl.setAttribute('type', 'text/css')
    ;(doc.head ?? doc.documentElement).appendChild(styleEl)
  }
  const css = serializeCssRules(rules)
  styleEl.textContent = css ? `\n${css}\n` : ''
  return serializeHtmlDocument(doc)
}

/**
 * Valida um seletor CSS usando o parser do navegador. Retorna mensagem de erro ou null se válido.
 */
export function validateSelector(selector: string): string | null {
  const sel = selector.trim()
  if (!sel) return 'Informe um seletor (ex.: p, .destaque, #conteudo, table td).'
  if (/[{};]/.test(sel)) return 'O seletor não pode conter {, } ou ;.'
  const el = ensureValidator()
  if (!el) return null
  el.textContent = `${sel} { color: red; }`
  let ok = false
  try {
    const sheet = el.sheet
    if (sheet && sheet.cssRules.length === 1) {
      const rule = sheet.cssRules[0]
      if (rule.type === 1) {
        const text = (rule as CSSStyleRule).selectorText
        ok = !!text && text.length > 0
      }
    }
  } catch {
    ok = false
  }
  el.textContent = ''
  return ok ? null : `Seletor inválido: "${sel}". Verifique classes, IDs e a sintaxe.`
}

/** Sugere um seletor para o elemento selecionado (tag#id, tag.classe ou tag). */
export function suggestSelector(tag: string, attrs: Record<string, string>): string {
  const t = tag.toLowerCase() || 'p'
  if (attrs.id) return `#${attrs.id.trim().split(/\s+/)[0]}`
  if (attrs.class) {
    const classes = attrs.class.trim().split(/\s+/).filter(Boolean)
    if (classes.length) return `.${classes.map((c) => c.replace(/[^a-zA-Z0-9_-]/g, '')).filter(Boolean).join('.')}`
  }
  return t
}

/** Lista de propriedades CSS comuns para autocompletar no formulário de regras. */
export const COMMON_CSS_PROPERTIES: string[] = [
  'color',
  'background-color',
  'background-image',
  'background-repeat',
  'background-position',
  'background-size',
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'line-height',
  'letter-spacing',
  'text-align',
  'text-decoration',
  'text-transform',
  'margin',
  'margin-top',
  'margin-right',
  'margin-bottom',
  'margin-left',
  'padding',
  'padding-top',
  'padding-right',
  'padding-bottom',
  'padding-left',
  'border',
  'border-width',
  'border-style',
  'border-color',
  'border-radius',
  'border-collapse',
  'width',
  'height',
  'max-width',
  'min-width',
  'max-height',
  'display',
  'position',
  'top',
  'right',
  'bottom',
  'left',
  'float',
  'clear',
  'z-index',
  'list-style-type',
  'vertical-align',
  'white-space',
  'overflow',
  'opacity',
  'box-shadow',
  'text-shadow',
  'cursor',
  'visibility'
]
