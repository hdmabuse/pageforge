/**
 * Relatórios do painel Resultados: busca no código, validação estrutural de HTML,
 * coleta de links e verificação de compatibilidade com navegadores.
 * Funções puras (sem DOM), reutilizáveis em testes.
 */
import { lineColumnAt, p5AllElements, type P5Element } from './sourceMap'
import type { ResultItem } from '../store/editorStore'
import { uid } from './util'

function makeItem(
  html: string,
  severity: ResultItem['severity'],
  message: string,
  offset?: number,
  length = 0,
  detail?: string
): ResultItem {
  const line = offset != null ? lineColumnAt(html, offset).line : undefined
  return { id: uid('r'), severity, message, offset, length, line, detail }
}

// ---------------------------------------------------------------------------
// Busca
// ---------------------------------------------------------------------------
export interface SearchOptions {
  regex?: boolean
  caseSensitive?: boolean
}

export interface SearchOutcome {
  items: ResultItem[]
  summary: string
  error?: string
}

export function runSearch(html: string, query: string, options: SearchOptions = {}): SearchOutcome {
  const q = query
  if (!q) return { items: [], summary: 'Digite um texto para buscar.', error: 'Digite um texto para buscar.' }
  let pattern: RegExp
  try {
    const source = options.regex ? q : q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    pattern = new RegExp(source, options.caseSensitive ? 'g' : 'gi')
  } catch (err) {
    const message = `Expressão regular inválida: ${(err as Error).message}`
    return { items: [], summary: message, error: message }
  }
  const items: ResultItem[] = []
  const max = 300
  let count = 0
  let match: RegExpExecArray | null
  let truncated = false
  while ((match = pattern.exec(html)) !== null) {
    if (match[0].length === 0) {
      pattern.lastIndex += 1
      if (pattern.lastIndex > html.length) break
      continue
    }
    count += 1
    if (items.length >= max) {
      truncated = true
      // continua contando sem armazenar
      pattern.lastIndex = match.index + Math.max(1, match[0].length)
      continue
    }
    const offset = match.index
    const lineStart = html.lastIndexOf('\n', offset - 1) + 1
    let lineEnd = html.indexOf('\n', offset)
    if (lineEnd === -1) lineEnd = html.length
    const lineText = html.slice(lineStart, lineEnd).trim()
    const snippet = match[0].length > 90 ? `${match[0].slice(0, 87)}…` : match[0]
    items.push(
      makeItem(html, 'info', `“${snippet}”`, offset, match[0].length, lineText.length > 160 ? `${lineText.slice(0, 157)}…` : lineText)
    )
    if (match[0].length === 0) pattern.lastIndex += 1
  }
  if (count === 0) {
    return {
      items: [makeItem(html, 'ok', `Nenhuma ocorrência de “${q}” foi encontrada.`)],
      summary: `Nenhuma ocorrência de “${q}”.`
    }
  }
  return {
    items,
    summary: `${count} ocorrência${count === 1 ? '' : 's'} de “${q}”${truncated ? ` (exibindo as primeiras ${max})` : ''}.`
  }
}

// ---------------------------------------------------------------------------
// Validação estrutural de HTML
// ---------------------------------------------------------------------------
const VOID_TAGS = new Set([
  'area', 'base', 'basefont', 'bgsound', 'br', 'col', 'command', 'embed', 'frame', 'hr', 'img', 'input', 'isindex',
  'keygen', 'link', 'meta', 'param', 'source', 'track', 'wbr'
])

const RAW_TEXT_TAGS = new Set(['script', 'style', 'textarea', 'title', 'xmp', 'noembed', 'noframes'])

const OPTIONAL_CLOSE_TAGS = new Set([
  'html', 'head', 'body', 'li', 'dt', 'dd', 'p', 'rt', 'rp', 'option', 'optgroup', 'colgroup', 'caption', 'thead',
  'tbody', 'tfoot', 'tr', 'td', 'th'
])

const TAGS_THAT_CLOSE_P = new Set([
  'address', 'article', 'aside', 'blockquote', 'details', 'div', 'dl', 'fieldset', 'figcaption', 'figure', 'footer',
  'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hgroup', 'hr', 'main', 'menu', 'nav', 'ol', 'p', 'pre',
  'section', 'table', 'ul'
])

function scanTagEnd(html: string, from: number): number {
  let quote = ''
  for (let i = from; i < html.length; i++) {
    const ch = html[i]
    if (quote) {
      if (ch === quote) quote = ''
    } else if (ch === '"' || ch === "'") {
      quote = ch
    } else if (ch === '>') {
      return i + 1
    }
  }
  return html.length
}

export interface ValidationOutcome {
  items: ResultItem[]
  summary: string
  errors: number
  warnings: number
}

export function validateHtml(html: string): ValidationOutcome {
  const items: ResultItem[] = []
  const add = (severity: ResultItem['severity'], message: string, offset?: number, length = 0): void => {
    items.push(makeItem(html, severity, message, offset, length))
  }

  const doctypeMatch = /^\s*(?:\uFEFF)?<!doctype\s+html/i.exec(html)
  if (!doctypeMatch) {
    add('warning', 'Documento sem a declaração <!DOCTYPE html> no início. Sem ela, o navegador pode usar o "modo quirks".', 0, 0)
  }

  interface OpenTag {
    name: string
    offset: number
  }
  const stack: OpenTag[] = []
  const skipRaw = (name: string, from: number, openOffset: number): number => {
    const re = new RegExp(`</${name}(?=[\\s/>])`, 'i')
    const m = re.exec(html.slice(from))
    if (!m) {
      if (['script', 'style', 'textarea', 'title'].includes(name)) {
        add('error', `A tag <${name}> não foi fechada.`, openOffset, 0)
      }
      return html.length
    }
    const closeStart = from + m.index
    return scanTagEnd(html, closeStart + 2 + name.length)
  }

  let i = 0
  const n = html.length
  while (i < n) {
    const lt = html.indexOf('<', i)
    if (lt === -1) break
    if (html.startsWith('<!--', lt)) {
      const end = html.indexOf('-->', lt + 4)
      if (end === -1) {
        add('warning', 'Comentário HTML não fechado (falta "-->").', lt, 4)
        break
      }
      i = end + 3
      continue
    }
    if (html.startsWith('<![CDATA[', lt)) {
      const end = html.indexOf(']]>', lt + 9)
      i = end === -1 ? n : end + 3
      continue
    }
    if (html.startsWith('<?', lt)) {
      // Bloco de processamento (ex.: <?php ... ?>): não faz parte da árvore HTML.
      const end = html.indexOf('?>', lt + 2)
      i = end === -1 ? n : end + 2
      continue
    }
    const next = html[lt + 1] ?? ''
    if (next === '!') {
      i = scanTagEnd(html, lt + 2)
      continue
    }
    if (next === '/') {
      const end = scanTagEnd(html, lt + 2)
      const raw = html.slice(lt + 2, end)
      const m = /^([a-zA-Z][a-zA-Z0-9-]*)/.exec(raw)
      i = end
      if (!m) continue
      const name = m[1].toLowerCase()
      if (VOID_TAGS.has(name)) {
        add('warning', `Tag de fechamento </${name}> para um elemento vazio (void).`, lt, end - lt)
        continue
      }
      let idx = -1
      for (let k = stack.length - 1; k >= 0; k--) {
        if (stack[k].name === name) {
          idx = k
          break
        }
      }
      if (idx === -1) {
        add('error', `Tag de fechamento </${name}> sem uma tag de abertura correspondente.`, lt, end - lt)
        continue
      }
      for (let k = stack.length - 1; k > idx; k--) {
        const open = stack[k]
        if (!OPTIONAL_CLOSE_TAGS.has(open.name)) {
          add('error', `A tag <${open.name}> não foi fechada antes de </${name}>.`, open.offset, 0)
        }
      }
      stack.length = idx
      continue
    }
    if (!/[a-zA-Z]/.test(next)) {
      i = lt + 1
      continue
    }

    const end = scanTagEnd(html, lt + 1)
    const tagText = html.slice(lt, end)
    i = end
    const m = /^<([a-zA-Z][a-zA-Z0-9-]*)/.exec(tagText)
    if (!m) continue
    const name = m[1].toLowerCase()
    const selfClosing = /\/\s*>$/.test(tagText)

    // Elementos de texto bruto: o conteúdo não é HTML, então pulamos até o fechamento.
    if (RAW_TEXT_TAGS.has(name) && !selfClosing) {
      i = skipRaw(name, i, lt)
      continue
    }

    // Regras simplificadas de fechamento implícito (tags opcionais).
    const top = (): OpenTag | undefined => stack[stack.length - 1]
    const popWhile = (names: string[]): void => {
      while (stack.length && names.includes(stack[stack.length - 1].name)) stack.pop()
    }
    if (name === 'li') popWhile(['li', 'p'])
    if (name === 'dt' || name === 'dd') popWhile(['dt', 'dd', 'p'])
    if (name === 'option') popWhile(['option'])
    if (name === 'optgroup') popWhile(['option', 'optgroup'])
    if (name === 'tr') popWhile(['td', 'th', 'tr', 'p'])
    if (name === 'td' || name === 'th') popWhile(['td', 'th', 'p'])
    if (['thead', 'tbody', 'tfoot'].includes(name)) popWhile(['td', 'th', 'tr', 'thead', 'tbody', 'tfoot', 'caption', 'colgroup', 'p'])
    if (name === 'caption' || name === 'colgroup' || name === 'col') popWhile(['caption', 'colgroup', 'p'])
    if (TAGS_THAT_CLOSE_P.has(name) && top()?.name === 'p') stack.pop()
    if (name === 'body' && top()?.name === 'head') stack.pop()
    if (name === 'html' && stack.some((t) => t.name === 'html')) {
      // <html> duplicado: ignora a abertura (o parser HTML também ignora).
      continue
    }

    if (VOID_TAGS.has(name) || selfClosing) continue
    stack.push({ name, offset: lt })
  }

  for (let k = stack.length - 1; k >= 0; k--) {
    const open = stack[k]
    if (!OPTIONAL_CLOSE_TAGS.has(open.name)) {
      add('error', `A tag <${open.name}> não foi fechada.`, open.offset, 0)
    }
  }

  // Ordena por posição no documento (mantém o aviso de doctype no início).
  items.sort((a, b) => (a.offset ?? 0) - (b.offset ?? 0))

  const errors = items.filter((it) => it.severity === 'error').length
  const warnings = items.filter((it) => it.severity === 'warning').length
  if (errors === 0 && warnings === 0) {
    items.push(makeItem(html, 'ok', 'Nenhum problema estrutural encontrado no HTML.'))
  }
  const summary =
    errors === 0 && warnings === 0
      ? 'Nenhum erro ou aviso estrutural encontrado.'
      : `${errors} erro${errors === 1 ? '' : 's'} e ${warnings} aviso${warnings === 1 ? '' : 's'} encontrado${errors + warnings === 1 ? '' : 's'}.`
  return { items, summary, errors, warnings }
}

// ---------------------------------------------------------------------------
// Links
// ---------------------------------------------------------------------------
export interface LinkRef {
  tag: string
  attr: 'href' | 'src'
  value: string
  path: number[] | null
  offset?: number
  length?: number
}

const HREF_TAGS = new Set(['a', 'area', 'link'])
const SRC_TAGS = new Set(['img', 'script', 'iframe', 'frame', 'embed', 'source', 'video', 'audio', 'track', 'input'])

export function collectLinks(html: string): LinkRef[] {
  const links: LinkRef[] = []
  try {
    const all = p5AllElements(html)
    for (const { node, path } of all) {
      const tag = node.tagName.toLowerCase()
      const loc = node.sourceCodeLocation
      const startTag = loc?.startTag
      const base = { tag, path, offset: startTag?.startOffset ?? loc?.startOffset, length: (startTag?.endOffset ?? loc?.endOffset ?? 0) - (startTag?.startOffset ?? loc?.startOffset ?? 0) }
      const attrs = node.attrs
      if (HREF_TAGS.has(tag)) {
        const attr = attrs.find((a) => a.name === 'href')
        if (attr) links.push({ ...base, attr: 'href', value: attr.value })
      }
      if (SRC_TAGS.has(tag)) {
        if (tag === 'input' && (attrs.find((a) => a.name === 'type')?.value ?? '').toLowerCase() !== 'image') continue
        const attr = attrs.find((a) => a.name === 'src')
        if (attr) links.push({ ...base, attr: 'src', value: attr.value })
      }
    }
  } catch {
    /* HTML inválido */
  }
  return links
}

// ---------------------------------------------------------------------------
// Compatibilidade com navegadores
// ---------------------------------------------------------------------------
const HTML5_TAGS = new Set([
  'article', 'aside', 'audio', 'bdi', 'canvas', 'data', 'datalist', 'details', 'dialog', 'embed', 'figcaption',
  'figure', 'footer', 'header', 'main', 'mark', 'meter', 'nav', 'output', 'picture', 'progress', 'section', 'source',
  'summary', 'svg', 'template', 'time', 'track', 'video', 'wbr'
])

const DEPRECATED_TAGS: Record<string, string> = {
  acronym: 'Use <abbr>.',
  applet: 'Applets Java não são executados por navegadores modernos. Prefira JavaScript/canvas.',
  basefont: 'Use CSS (font-family, font-size, color) no body.',
  big: 'Use CSS font-size.',
  center: 'Use CSS text-align: center ou margin: 0 auto.',
  dir: 'Use <ul> com list-style.',
  font: 'Use CSS (font-family, font-size, color).',
  frame: 'Quadros (frames) foram removidos do HTML5; use iframe ou layout CSS.',
  frameset: 'Framesets foram removidos do HTML5; use iframe ou layout CSS.',
  isindex: 'Elemento obsoleto; use um formulário com <input>.',
  noframes: 'Elemento obsoleto junto com frameset.',
  strike: 'Use CSS text-decoration: line-through ou <s>.',
  tt: 'Use CSS font-family monospace ou <code>.'
}

const DEPRECATED_ATTRS: Record<string, string[]> = {
  align: ['p', 'div', 'table', 'tr', 'td', 'th', 'img', 'hr', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'caption', 'legend', 'object', 'iframe', 'col', 'colgroup', 'thead', 'tbody', 'tfoot'],
  bgcolor: ['body', 'table', 'tr', 'td', 'th', 'thead', 'tbody', 'tfoot'],
  background: ['body', 'table', 'td', 'th', 'tr', 'thead', 'tbody', 'tfoot'],
  border: ['table', 'img', 'object'],
  cellpadding: ['table'],
  cellspacing: ['table'],
  valign: ['td', 'th', 'tr', 'thead', 'tbody', 'tfoot', 'col', 'colgroup'],
  hspace: ['img', 'object', 'iframe', 'table'],
  vspace: ['img', 'object', 'iframe', 'table'],
  face: ['font', 'basefont'],
  color: ['font', 'basefont'],
  size: ['font', 'basefont', 'hr'],
  text: ['body'],
  link: ['body'],
  vlink: ['body'],
  alink: ['body'],
  frameborder: ['iframe', 'frame', 'frameset'],
  marginwidth: ['iframe', 'frame', 'frameset'],
  marginheight: ['iframe', 'frame', 'frameset'],
  scrolling: ['iframe', 'frame', 'frameset'],
  language: ['script'],
  compact: ['ul', 'ol', 'dl'],
  clear: ['br'],
  noshade: ['hr']
}

interface CssFeature {
  re: RegExp
  label: string
  level: 'info' | 'warning'
  message: string
}

const CSS_FEATURES: CssFeature[] = [
  {
    re: /\bdisplay\s*:\s*(inline-)?(flex|grid)\b/i,
    label: 'display: flex/grid',
    level: 'warning',
    message: 'display: flex/grid (Flexbox/Grid) não é suportado por navegadores antigos (IE9 e anteriores; IE10/11 têm suporte parcial).'
  },
  {
    re: /\b(border-radius|box-shadow|text-shadow|linear-gradient|radial-gradient|transition|transform|animation)\s*:/i,
    label: 'CSS3',
    level: 'info',
    message: 'Recurso CSS3 (cantos arredondados, sombras, gradientes, transições, transformações ou animações) não é suportado pelo IE8 e anteriores.'
  },
  {
    re: /\b(rgba?|hsla?)\s*\(/i,
    label: 'cores rgba/hsl',
    level: 'info',
    message: 'Cores rgba()/hsl() não são suportadas pelo IE8 e anteriores; para navegadores antigos, informe uma cor sólida de fallback antes.'
  },
  {
    re: /@media\b/i,
    label: 'media queries',
    level: 'info',
    message: 'Media queries (layouts responsivos) requerem navegadores modernos; o IE8 e anteriores as ignoram.'
  },
  {
    re: /@font-face\b/i,
    label: '@font-face',
    level: 'info',
    message: '@font-face requer suporte a fontes web (IE9+); defina fontes alternativas seguras na font-family.'
  }
]

export interface CompatibilityOutcome {
  items: ResultItem[]
  summary: string
  warnings: number
  infos: number
}

export function checkCompatibility(html: string): CompatibilityOutcome {
  const items: ResultItem[] = []
  const seen = new Set<string>()
  const add = (
    key: string,
    severity: ResultItem['severity'],
    message: string,
    offset?: number,
    detail?: string,
    once = true
  ): void => {
    const k = `${key}`
    if (once) {
      if (seen.has(k)) return
      seen.add(k)
    }
    items.push(makeItem(html, severity, message, offset, 0, detail))
  }

  const doctype = /^\s*(?:\uFEFF)?<!doctype\s+html/i.test(html)
  if (!doctype) {
    add('no-doctype', 'warning', 'Documento sem <!DOCTYPE html>: sem ele o navegador entra em modo quirks, com comportamento inconsistente entre navegadores.', 0)
  }

  try {
    const all = p5AllElements(html)
    for (const { node } of all) {
      const el: P5Element = node
      const tag = el.tagName.toLowerCase()
      const offset = el.sourceCodeLocation?.startTag?.startOffset ?? el.sourceCodeLocation?.startOffset
      const attrs = new Map(el.attrs.map((a) => [a.name.toLowerCase(), a.value]))

      if (DEPRECATED_TAGS[tag]) {
        add(`dep-tag-${tag}`, 'warning', `Elemento obsoleto <${tag}>: ${DEPRECATED_TAGS[tag]}`, offset)
      }
      if (tag === 'object' || tag === 'embed') {
        const type = (attrs.get('type') ?? '').toLowerCase()
        if (type.includes('shockwave') || type.includes('director') || (attrs.get('src') ?? attrs.get('data') ?? '').toLowerCase().endsWith('.swf')) {
          add(`plugin-${tag}`, 'warning', `Conteúdo de plug-in (${tag}${type ? `, ${type}` : ''}) não é executado por navegadores atuais sem plug-in/emulador.`, offset)
        }
      }
      if (HTML5_TAGS.has(tag)) {
        add(`html5-${tag}`, 'info', `Elemento HTML5 <${tag}>: requer navegador moderno; em versões antigas do IE pode ser necessário um "HTML5 shiv" ou não é reconhecido.`, offset)
      }
      for (const [attrName, value] of attrs) {
        const tags = DEPRECATED_ATTRS[attrName]
        if (tags && tags.includes(tag)) {
          add(
            `dep-attr-${tag}-${attrName}`,
            'warning',
            `Atributo obsoleto ${attrName}${value ? `="${value.length > 30 ? `${value.slice(0, 30)}…` : value}"` : ''} em <${tag}>: use CSS em vez de atributos de apresentação.`,
            offset
          )
        }
      }
      if (tag === 'img' && !attrs.has('alt')) {
        add('img-alt', 'warning', 'Imagem <img> sem atributo alt: prejudica acessibilidade e a compatibilidade com leitores de tela e navegadores em modo texto.', offset)
      }
      // Estilos inline
      const styleAttr = attrs.get('style')
      if (styleAttr) {
        for (const feature of CSS_FEATURES) {
          if (feature.re.test(styleAttr)) {
            add(`css-${feature.label}`, feature.level, feature.message, offset, `Trecho: style="${styleAttr.slice(0, 100)}${styleAttr.length > 100 ? '…' : ''}"`)
          }
        }
      }
    }
  } catch {
    /* HTML inválido */
  }

  // Blocos <style>
  const styleRe = /<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi
  let sm: RegExpExecArray | null
  while ((sm = styleRe.exec(html)) !== null) {
    const cssText = sm[1]
    const contentOffset = sm.index + sm[0].indexOf('>') + 1
    for (const feature of CSS_FEATURES) {
      if (feature.re.test(cssText)) {
        add(
          `css-${feature.label}`,
          feature.level,
          feature.message,
          contentOffset,
          `Detectado em bloco <style> (${feature.label}).`
        )
      }
    }
    const customProp = /(^|[{;\s])--[a-zA-Z0-9-]+\s*:/m.exec(cssText)
    if (customProp) {
      add('css-custom-props', 'warning', 'Propriedades personalizadas (variáveis CSS --nome) não são suportadas pelo IE e por navegadores antigos.', contentOffset, 'Detectado em bloco <style>.')
    }
  }

  // Codificação
  if (/<head[\s>]/i.test(html) && !/<meta[^>]+charset\s*=/i.test(html) && !/<meta[^>]+http-equiv\s*=\s*["']?content-type/i.test(html)) {
    add('no-charset', 'warning', 'Documento sem declaração de codificação (<meta charset="utf-8">): acentos podem aparecer corrompidos em alguns navegadores/servidores.', 0)
  }

  // Linguagem: recursos modernos de script
  const scriptRe = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi
  let jm: RegExpExecArray | null
  while ((jm = scriptRe.exec(html)) !== null) {
    const code = jm[2]
    const contentOffset = jm.index + jm[0].indexOf('>') + 1
    if (/\b(document\.querySelector|addEventListener)\b/.test(code)) {
      add('js-dom-modern', 'info', 'Uso de APIs modernas do DOM (querySelector/addEventListener): não funcionam no IE7 e anteriores.', contentOffset, 'Detectado em bloco <script>.')
    }
    if (/=>/.test(code) || /\b(const|let)\s+/.test(code)) {
      add('js-es6', 'info', 'Sintaxe moderna de JavaScript (const/let ou arrow functions) não é suportada pelo Internet Explorer (nem mesmo o IE11).', contentOffset, 'Detectado em bloco <script>.')
    }
    if (/\b(document\.write)\s*\(/.test(code)) {
      add('js-docwrite', 'info', 'document.write() pode sobrescrever a página se executado após o carregamento e é desencorajado em boas práticas modernas.', contentOffset, 'Detectado em bloco <script>.')
    }
  }

  items.sort((a, b) => (a.offset ?? Number.MAX_SAFE_INTEGER) - (b.offset ?? Number.MAX_SAFE_INTEGER))
  const warnings = items.filter((it) => it.severity === 'warning').length
  const infos = items.filter((it) => it.severity === 'info').length
  const summary =
    warnings === 0 && infos === 0
      ? 'Nenhum problema de compatibilidade relevante detectado.'
      : `${warnings} aviso${warnings === 1 ? '' : 's'} de compatibilidade e ${infos} observaç${infos === 1 ? 'ão' : 'ões'} informativa${infos === 1 ? '' : 's'}.`
  if (warnings === 0 && infos === 0) {
    items.push(makeItem(html, 'ok', 'Nenhum problema de compatibilidade relevante foi detectado pelas verificações disponíveis.'))
  }
  return { items, summary, warnings, infos }
}
