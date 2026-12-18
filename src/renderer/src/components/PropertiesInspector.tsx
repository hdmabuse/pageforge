import { useMemo, useState } from 'react'
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  ChevronDown,
  ChevronUp,
  Code2,
  Film,
  FormInput,
  Frame,
  Image as ImageIcon,
  Italic,
  Layers,
  Link2,
  Map as MapIcon,
  Pilcrow,
  SlidersHorizontal,
  Square,
  Table as TableIcon,
  Type
} from 'lucide-react'
import { activeTabOf, useStore } from '../store/editorStore'
import {
  applyToElement,
  describeElement,
  getElementByPath,
  getElementPath,
  getStyleObject,
  parseHtmlDocument,
  setAttr,
  setStyleProperty
} from '../lib/htmlDom'
import { extractCssUrl, toInt } from '../lib/util'
import { ColorInput, DraftInput, SelectInput } from './controls'
import { ImageMapDialog } from './ImageMapDialog'

const TEXT_TAGS = new Set([
  'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'span', 'div', 'li', 'ul', 'ol', 'dl', 'dt', 'dd', 'blockquote', 'pre',
  'label', 'strong', 'em', 'b', 'i', 'u', 's', 'small', 'big', 'font', 'section', 'article', 'header', 'footer',
  'nav', 'aside', 'main', 'figure', 'figcaption', 'address', 'cite', 'code', 'q', 'sub', 'sup', 'mark', 'time', 'center'
])
const TABLE_TAGS = new Set(['table', 'thead', 'tbody', 'tfoot', 'tr', 'td', 'th', 'caption', 'colgroup', 'col'])
const FORM_TAGS = new Set(['form', 'input', 'select', 'textarea', 'button', 'option', 'optgroup', 'fieldset', 'legend', 'datalist', 'output', 'progress', 'meter'])
const MEDIA_TAGS = new Set(['object', 'embed', 'applet', 'video', 'audio', 'source', 'track', 'param', 'canvas', 'svg', 'picture'])

type Variant = 'none' | 'outside' | 'page' | 'text' | 'image' | 'table' | 'form' | 'media' | 'frame' | 'generic'

function classify(tag: string, inBody: boolean, path: number[] | null): Variant {
  if (!inBody || path === null) return 'outside'
  const t = tag.toLowerCase()
  if (t === 'body') return path.length === 0 ? 'page' : 'text'
  if (path.length === 0) {
    if (t === 'frameset') return 'frame'
    return 'generic'
  }
  if (t === 'img') return 'image'
  if (TABLE_TAGS.has(t)) return 'table'
  if (t === 'a' || TEXT_TAGS.has(t)) return 'text'
  if (FORM_TAGS.has(t)) return 'form'
  if (MEDIA_TAGS.has(t)) return 'media'
  if (t === 'frame' || t === 'frameset') return 'frame'
  return 'generic'
}

const CONTEXT_LABEL: Record<Variant, string> = {
  none: 'Nenhuma seleção',
  outside: 'Fora do corpo',
  page: 'Página',
  text: 'Texto',
  image: 'Imagem',
  table: 'Tabela',
  form: 'Formulário',
  media: 'Mídia',
  frame: 'Quadros',
  generic: 'Elemento'
}

function ContextIcon({ variant }: { variant: Variant }): React.JSX.Element {
  const size = 14
  switch (variant) {
    case 'page':
      return <SlidersHorizontal size={size} />
    case 'text':
      return <Type size={size} />
    case 'image':
      return <ImageIcon size={size} />
    case 'table':
      return <TableIcon size={size} />
    case 'form':
      return <FormInput size={size} />
    case 'media':
      return <Film size={size} />
    case 'frame':
      return <Frame size={size} />
    case 'generic':
      return <Square size={size} />
    case 'outside':
      return <Code2 size={size} />
    default:
      return <Pilcrow size={size} />
  }
}

const FONT_OPTIONS: Array<[string, string]> = [
  ['', 'Padrão'],
  ['Arial, Helvetica, sans-serif', 'Arial'],
  ['Helvetica, Arial, sans-serif', 'Helvetica'],
  ['Verdana, Geneva, sans-serif', 'Verdana'],
  ['Tahoma, Geneva, sans-serif', 'Tahoma'],
  ['"Trebuchet MS", Helvetica, sans-serif', 'Trebuchet MS'],
  ['"Segoe UI", Tahoma, sans-serif', 'Segoe UI'],
  ['system-ui, sans-serif', 'Fonte do sistema'],
  ['Georgia, "Times New Roman", serif', 'Georgia'],
  ['"Times New Roman", Times, serif', 'Times New Roman'],
  ['"Courier New", Courier, monospace', 'Courier New'],
  ['Impact, Charcoal, sans-serif', 'Impact'],
  ['"Comic Sans MS", cursive, sans-serif', 'Comic Sans MS']
]

const SIZE_OPTIONS: Array<[string, string]> = [
  ['', 'Padrão'],
  ['10px', '10 px'],
  ['11px', '11 px'],
  ['12px', '12 px'],
  ['13px', '13 px'],
  ['14px', '14 px'],
  ['16px', '16 px'],
  ['18px', '18 px'],
  ['20px', '20 px'],
  ['24px', '24 px'],
  ['28px', '28 px'],
  ['32px', '32 px'],
  ['36px', '36 px'],
  ['48px', '48 px']
]

const ALIGN_OPTIONS: Array<[string, string]> = [
  ['', 'Padrão'],
  ['left', 'Esquerda'],
  ['center', 'Centro'],
  ['right', 'Direita'],
  ['justify', 'Justificado']
]

const TARGET_OPTIONS: Array<[string, string]> = [
  ['', 'Mesma janela'],
  ['_blank', 'Nova janela (_blank)'],
  ['_self', 'Mesma janela (_self)'],
  ['_parent', 'Quadro pai (_parent)'],
  ['_top', 'Janela inteira (_top)']
]

// ---------------------------------------------------------------------------
// Operações de tabela (usadas pelo inspetor)
// ---------------------------------------------------------------------------
function rowsOf(table: Element): Element[] {
  return Array.from(table.querySelectorAll('tr')).filter((tr) => tr.closest('table') === table)
}

function cellsOf(row: Element): Element[] {
  return Array.from(row.children).filter((c) => c.tagName === 'TD' || c.tagName === 'TH')
}

function makeCell(doc: Document, like: Element | null): Element {
  const el = doc.createElement(like && like.tagName === 'TH' ? 'th' : 'td')
  el.innerHTML = '&nbsp;'
  return el
}

function setTableRowCount(table: Element, doc: Document, target: number): void {
  const rows = rowsOf(table)
  while (rows.length < target) {
    const last = rows[rows.length - 1]
    if (last) {
      const clone = last.cloneNode(true) as Element
      for (const cell of cellsOf(clone)) {
        cell.innerHTML = '&nbsp;'
        cell.removeAttribute('colspan')
        cell.removeAttribute('rowspan')
      }
      last.parentElement?.appendChild(clone)
      rows.push(clone)
    } else {
      const tr = doc.createElement('tr')
      tr.appendChild(makeCell(doc, null))
      ;(table.querySelector('tbody') ?? table).appendChild(tr)
      rows.push(tr)
    }
  }
  while (rows.length > target) {
    rows.pop()?.remove()
  }
}

function setTableColCount(table: Element, doc: Document, target: number): void {
  for (const row of rowsOf(table)) {
    const cells = cellsOf(row)
    while (cells.length < target) {
      const cell = makeCell(doc, cells[cells.length - 1] ?? null)
      row.appendChild(cell)
      cells.push(cell)
    }
    while (cells.length > target) {
      cells.pop()?.remove()
    }
  }
}

function unwrapElement(el: Element): void {
  const parent = el.parentNode
  if (!parent) return
  while (el.firstChild) parent.insertBefore(el.firstChild, el)
  parent.removeChild(el)
}

// ---------------------------------------------------------------------------
export function PropertiesInspector(): React.JSX.Element {
  const tab = useStore(activeTabOf)
  const open = useStore((s) => s.inspectorOpen)
  const setOpen = useStore((s) => s.setInspectorOpen)
  const html = tab.html
  const sel = tab.selection
  const [mapOpen, setMapOpen] = useState(false)

  const parsed = useMemo(() => {
    try {
      return parseHtmlDocument(html)
    } catch {
      return null
    }
  }, [html])

  const pathKey = sel?.path ? sel.path.join('.') : 'null'
  const el = useMemo(() => {
    if (!parsed || !sel?.path) return null
    try {
      return getElementByPath(parsed, sel.path)
    } catch {
      return null
    }
  }, [parsed, pathKey, sel?.path])

  const style = useMemo(() => (el ? getStyleObject(el) : {}), [el])
  const attrs = useMemo(() => (el ? describeElement(el) : {}), [el])
  const tag = (sel?.tag ?? el?.tagName ?? '').toLowerCase()
  const variant: Variant = sel ? classify(tag, sel.inBody, sel.path) : 'none'

  const apply = (fn: (el: Element, doc: Document) => void, label: string, key?: string): void => {
    useStore.getState().applyToSelected(fn, label, { coalesceKey: key })
  }

  const mutateAtPath = (
    path: number[],
    fn: (el: Element, doc: Document) => void,
    label: string,
    key?: string
  ): void => {
    const st = useStore.getState()
    const current = activeTabOf(st)
    const next = applyToElement(current.html, path, fn)
    if (next !== current.html) {
      st.setHtml(next, label, {
        coalesceKey: key ? `${key}:${path.join('.')}` : undefined,
        icon: 'edit'
      })
    }
  }

  const styleField = (label: string, prop: string, widthClass: string, placeholder?: string): React.JSX.Element => (
    <div className={`insp-field ${widthClass}`} key={prop}>
      <label>{label}</label>
      <DraftInput
        value={style[prop] ?? ''}
        placeholder={placeholder}
        onCommit={(v) => apply((node) => setStyleProperty(node, prop, v.trim()), `Estilo: ${prop}`, `prop:${prop}`)}
      />
    </div>
  )

  // -----------------------------------------------------------------
  // Cabeçalho (sempre visível)
  // -----------------------------------------------------------------
  const idPart = attrs.id ? `#${attrs.id}` : ''
  const classPart = attrs.class
    ? '.' + attrs.class.trim().split(/\s+/).filter(Boolean).join('.')
    : ''
  const summary = sel ? `<${tag}${idPart}${classPart}>` : ''

  const header = (
    <div className="inspector-head">
      <span className="inspector-title">Inspetor de Propriedades</span>
      {sel && (
        <span className="inspector-context">
          <span className="ctx-icon">
            <ContextIcon variant={variant} />
          </span>
          {CONTEXT_LABEL[variant]}
        </span>
      )}
      {sel && <span className="inspector-elem mono">{summary}</span>}
      <span className="spacer" />
      <button
        type="button"
        className="btn sm icon ghost"
        title={open ? 'Recolher inspetor' : 'Expandir inspetor'}
        aria-label={open ? 'Recolher inspetor' : 'Expandir inspetor'}
        onClick={() => setOpen(!open)}
      >
        {open ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
      </button>
    </div>
  )

  if (!open) {
    return (
      <section className="inspector collapsed" aria-label="Inspetor de Propriedades">
        {header}
      </section>
    )
  }

  // -----------------------------------------------------------------
  // Conteúdo por variante
  // -----------------------------------------------------------------
  let body: React.JSX.Element

  if (variant === 'none' || !sel || !el || !parsed) {
    body = (
      <div className="insp-empty">
        <Pilcrow size={15} />
        <span>
          Clique em um elemento na área de Design ou posicione o cursor no Código para ver e editar suas propriedades.
        </span>
      </div>
    )
  } else if (variant === 'outside') {
    body = (
      <div className="insp-empty">
        <Code2 size={15} />
        <span>
          O elemento selecionado está fora do &lt;body&gt; ({summary}). Edite seus atributos no modo Código ou use a
          barra Inserir (Metadados/Script) para adicioná-los ao &lt;head&gt;.
        </span>
      </div>
    )
  } else if (variant === 'page') {
    const title = parsed.title ?? ''
    const bg = style['background-color'] || attrs.bgcolor || ''
    const textColor = style.color || ''
    const bgImage = extractCssUrl(style['background-image'])
    body = (
      <div className="insp-grid">
        <div className="insp-group">
          <div className="insp-field w-200">
            <label>Título do documento</label>
            <DraftInput
              value={title}
              placeholder="Título exibido na aba do navegador"
              onCommit={(v) =>
                apply(
                  (_node, doc) => {
                    doc.title = v
                  },
                  'Título da página',
                  'page:title'
                )
              }
            />
          </div>
        </div>
        <div className="insp-group">
          <div className="insp-field w-130">
            <label>Cor de fundo</label>
            <ColorInput
              value={bg}
              title="Cor de fundo da página"
              onCommit={(v) =>
                apply(
                  (node) => {
                    node.removeAttribute('bgcolor')
                    setStyleProperty(node, 'background-color', v)
                  },
                  'Página: cor de fundo',
                  'page:bg'
                )
              }
            />
          </div>
          <div className="insp-field w-130">
            <label>Cor do texto</label>
            <ColorInput
              value={textColor}
              title="Cor padrão do texto"
              onCommit={(v) =>
                apply((node) => setStyleProperty(node, 'color', v), 'Página: cor do texto', 'page:color')
              }
            />
          </div>
        </div>
        <div className="insp-group">
          <div className="insp-field w-200">
            <label>Imagem de fundo (URL)</label>
            <DraftInput
              value={bgImage}
              placeholder="imagens/fundo.jpg"
              onCommit={(v) =>
                apply(
                  (node) => {
                    const url = v.trim()
                    if (!url) {
                      setStyleProperty(node, 'background-image', '')
                      setStyleProperty(node, 'background-repeat', '')
                      setStyleProperty(node, 'background-size', '')
                    } else {
                      setStyleProperty(node, 'background-image', `url("${url}")`)
                      setStyleProperty(node, 'background-repeat', 'no-repeat')
                      setStyleProperty(node, 'background-size', 'cover')
                    }
                  },
                  'Página: imagem de fundo',
                  'page:bgimage'
                )
              }
            />
          </div>
        </div>
      </div>
    )
  } else if (variant === 'image') {
    const parentA =
      el.parentElement && el.parentElement.tagName === 'A' && el.parentElement.children.length === 1
        ? el.parentElement
        : null
    const linkHref = parentA?.getAttribute('href') ?? ''
    const linkTarget = parentA?.getAttribute('target') ?? ''
    const applyLink = (href: string, target: string): void => {
      apply(
        (node, doc) => {
          const clean = href.trim()
          const anchor = node.parentElement && node.parentElement.tagName === 'A' && node.parentElement.children.length === 1 ? node.parentElement : null
          if (!clean) {
            if (anchor) unwrapElement(anchor)
            return
          }
          if (anchor) {
            anchor.setAttribute('href', clean)
            if (target) anchor.setAttribute('target', target)
            else anchor.removeAttribute('target')
            return
          }
          const a = doc.createElement('a')
          a.setAttribute('href', clean)
          if (target) a.setAttribute('target', target)
          node.parentNode?.insertBefore(a, node)
          a.appendChild(node)
        },
        'Imagem: link',
        'img:link'
      )
    }
    const setDim = (prop: 'width' | 'height', raw: string): void => {
      apply(
        (node) => {
          const v = raw.trim()
          if (!v) {
            node.removeAttribute(prop)
            if (node instanceof HTMLElement) node.style.removeProperty(prop)
            return
          }
          const n = toInt(v, NaN)
          if (!Number.isFinite(n) || n <= 0) return
          node.setAttribute(prop, String(n))
          if (node instanceof HTMLElement && node.style.getPropertyValue(prop)) node.style.setProperty(prop, `${n}px`)
        },
        `Imagem: ${prop === 'width' ? 'largura' : 'altura'}`,
        `img:${prop}`
      )
    }
    body = (
      <>
        <div className="insp-grid">
          <div className="insp-group">
            <div className="insp-field w-200">
              <label>Origem (src)</label>
              <DraftInput
                value={attrs.src ?? ''}
                placeholder="imagens/foto.jpg"
                onCommit={(v) => apply((node) => setAttr(node, 'src', v.trim()), 'Imagem: origem', 'img:src')}
              />
            </div>
            <div className="insp-field w-160">
              <label>Texto alternativo (alt)</label>
              <DraftInput
                value={attrs.alt ?? ''}
                placeholder="Descrição da imagem"
                onCommit={(v) => apply((node) => setAttr(node, 'alt', v), 'Imagem: texto alternativo', 'img:alt')}
              />
            </div>
          </div>
          <div className="insp-group">
            <div className="insp-field w-70">
              <label>Largura (px)</label>
              <DraftInput
                value={(style.width ? style.width.replace(/px$/, '') : attrs.width) ?? ''}
                placeholder="auto"
                inputMode="numeric"
                onCommit={(v) => setDim('width', v)}
              />
            </div>
            <div className="insp-field w-70">
              <label>Altura (px)</label>
              <DraftInput
                value={(style.height ? style.height.replace(/px$/, '') : attrs.height) ?? ''}
                placeholder="auto"
                inputMode="numeric"
                onCommit={(v) => setDim('height', v)}
              />
            </div>
            <div className="insp-field w-70">
              <label>Borda</label>
              <DraftInput
                value={attrs.border ?? ''}
                placeholder="0"
                inputMode="numeric"
                onCommit={(v) =>
                  apply(
                    (node) => setAttr(node, 'border', v.trim() === '' || v.trim() === '0' ? null : String(toInt(v, 0))),
                    'Imagem: borda',
                    'img:border'
                  )
                }
              />
            </div>
            <div className="insp-field w-110">
              <label>Alinhamento</label>
              <SelectInput
                value={attrs.align ?? ''}
                ariaLabel="Alinhamento da imagem"
                options={[
                  ['', 'Nenhum'],
                  ['left', 'Esquerda'],
                  ['right', 'Direita'],
                  ['top', 'Superior'],
                  ['middle', 'Meio'],
                  ['bottom', 'Inferior']
                ]}
                onCommit={(v) => apply((node) => setAttr(node, 'align', v), 'Imagem: alinhamento', 'img:align')}
              />
            </div>
          </div>
          <div className="insp-group">
            <div className="insp-field w-160">
              <label>Link</label>
              <DraftInput
                value={linkHref}
                placeholder="https://..."
                onCommit={(v) => applyLink(v, linkTarget)}
              />
            </div>
            <div className="insp-field w-110">
              <label>Destino do link</label>
              <SelectInput
                value={linkTarget}
                ariaLabel="Destino do link"
                options={TARGET_OPTIONS}
                onCommit={(v) => applyLink(linkHref, v)}
              />
            </div>
            <div className="insp-field w-90">
              <label>Mapa de imagem</label>
              <button
                type="button"
                className="btn"
                style={{ height: 26 }}
                title="Criar ou editar áreas clicáveis (mapa de imagem)"
                onClick={() => setMapOpen(true)}
              >
                <MapIcon size={13} /> {attrs.usemap ? 'Editar mapa' : 'Criar mapa'}
              </button>
            </div>
          </div>
        </div>
        {mapOpen && sel.path && (
          <ImageMapDialog
            imagePath={sel.path}
            mapName={(attrs.usemap ?? '').replace(/^#/, '')}
            onClose={() => setMapOpen(false)}
          />
        )}
      </>
    )
  } else if (variant === 'table') {
    const tableEl = tag === 'table' ? el : el.closest('table')
    const tablePath = tableEl ? getElementPath(tableEl, parsed) : null
    if (!tableEl || !tablePath) {
      body = <div className="insp-empty">Selecione uma tabela para editar suas propriedades.</div>
    } else {
      const tAttrs = describeElement(tableEl)
      const tStyle = getStyleObject(tableEl)
      const rows = rowsOf(tableEl)
      const rowCount = rows.length
      const colCount = rows.reduce((max, row) => Math.max(max, cellsOf(row).length), 0)
      const tApply = (fn: (table: Element, doc: Document) => void, label: string, key: string): void =>
        mutateAtPath(tablePath, fn, label, key)
      const tableLabel = tag === 'table' ? 'Tabela' : `Tabela (célula <${tag}>)`
      body = (
        <div className="insp-grid">
          <div className="insp-group">
            <div className="insp-field w-70">
              <label>Linhas</label>
              <DraftInput
                value={String(rowCount)}
                inputMode="numeric"
                onCommit={(v) => {
                  const target = Math.max(1, Math.min(500, toInt(v, rowCount)))
                  tApply((table, doc) => setTableRowCount(table, doc, target), `${tableLabel}: linhas`, 'table:rows')
                }}
              />
            </div>
            <div className="insp-field w-70">
              <label>Colunas</label>
              <DraftInput
                value={String(colCount)}
                inputMode="numeric"
                onCommit={(v) => {
                  const target = Math.max(1, Math.min(100, toInt(v, colCount)))
                  tApply((table, doc) => setTableColCount(table, doc, target), `${tableLabel}: colunas`, 'table:cols')
                }}
              />
            </div>
            <div className="insp-field w-90">
              <label>Largura</label>
              <DraftInput
                value={tAttrs.width ?? ''}
                placeholder="100% ou 600"
                onCommit={(v) =>
                  tApply((table) => setAttr(table, 'width', v.trim()), `${tableLabel}: largura`, 'table:width')
                }
              />
            </div>
            <div className="insp-field w-70">
              <label>Borda</label>
              <DraftInput
                value={tAttrs.border ?? ''}
                placeholder="0"
                inputMode="numeric"
                onCommit={(v) =>
                  tApply(
                    (table) => setAttr(table, 'border', v.trim() === '' ? null : String(toInt(v, 0))),
                    `${tableLabel}: borda`,
                    'table:border'
                  )
                }
              />
            </div>
          </div>
          <div className="insp-group">
            <div className="insp-field w-90">
              <label>Espaç. interno</label>
              <DraftInput
                value={tAttrs.cellpadding ?? ''}
                placeholder="0"
                inputMode="numeric"
                onCommit={(v) =>
                  tApply(
                    (table) => setAttr(table, 'cellpadding', v.trim() === '' ? null : String(toInt(v, 0))),
                    `${tableLabel}: espaçamento interno`,
                    'table:cellpadding'
                  )
                }
              />
            </div>
            <div className="insp-field w-90">
              <label>Espaç. células</label>
              <DraftInput
                value={tAttrs.cellspacing ?? ''}
                placeholder="0"
                inputMode="numeric"
                onCommit={(v) =>
                  tApply(
                    (table) => setAttr(table, 'cellspacing', v.trim() === '' ? null : String(toInt(v, 0))),
                    `${tableLabel}: espaçamento entre células`,
                    'table:cellspacing'
                  )
                }
              />
            </div>
            <div className="insp-field w-130">
              <label>Cor de fundo</label>
              <ColorInput
                value={tAttrs.bgcolor ?? tStyle['background-color'] ?? ''}
                title="Cor de fundo da tabela"
                onCommit={(v) =>
                  tApply(
                    (table) => {
                      setAttr(table, 'bgcolor', v || null)
                      if (table instanceof HTMLElement && table.style.getPropertyValue('background-color')) {
                        table.style.setProperty('background-color', v)
                      }
                    },
                    `${tableLabel}: cor de fundo`,
                    'table:bg'
                  )
                }
              />
            </div>
            <div className="insp-field w-110">
              <label>Alinhamento</label>
              <SelectInput
                value={tAttrs.align ?? ''}
                ariaLabel="Alinhamento da tabela"
                options={[
                  ['', 'Padrão'],
                  ['left', 'Esquerda'],
                  ['center', 'Centro'],
                  ['right', 'Direita']
                ]}
                onCommit={(v) => tApply((table) => setAttr(table, 'align', v), `${tableLabel}: alinhamento`, 'table:align')}
              />
            </div>
          </div>
          <div className="insp-group">
            <div className="insp-field w-130">
              <label>ID</label>
              <DraftInput
                value={tAttrs.id ?? ''}
                onCommit={(v) => tApply((table) => setAttr(table, 'id', v.trim()), `${tableLabel}: id`, 'table:id')}
              />
            </div>
            <div className="insp-field w-130">
              <label>Classe</label>
              <DraftInput
                value={tAttrs.class ?? ''}
                onCommit={(v) => tApply((table) => setAttr(table, 'class', v.trim()), `${tableLabel}: classe`, 'table:class')}
              />
            </div>
          </div>
        </div>
      )
    }
  } else if (variant === 'form') {
    const isInput = ['input', 'textarea', 'select', 'button', 'option'].includes(tag)
    const applyAttr = (name: string, value: string, label: string): void => {
      apply((node) => setAttr(node, name, value.trim() === '' ? null : value.trim()), label, `form:${name}`)
    }
    body = (
      <div className="insp-grid">
        <div className="insp-group">
          <div className="insp-field w-130">
            <label>Nome (name)</label>
            <DraftInput value={attrs.name ?? ''} onCommit={(v) => applyAttr('name', v, 'Formulário: name')} />
          </div>
          <div className="insp-field w-110">
            <label>ID</label>
            <DraftInput value={attrs.id ?? ''} onCommit={(v) => applyAttr('id', v, 'Formulário: id')} />
          </div>
          {isInput && (
            <div className="insp-field w-160">
              <label>Valor (value)</label>
              <DraftInput value={attrs.value ?? ''} onCommit={(v) => applyAttr('value', v, 'Formulário: value')} />
            </div>
          )}
          {tag === 'input' && (
            <div className="insp-field w-130">
              <label>Tipo (type)</label>
              <SelectInput
                value={attrs.type ?? 'text'}
                ariaLabel="Tipo do campo"
                options={[
                  ['text', 'Texto'],
                  ['email', 'E-mail'],
                  ['password', 'Senha'],
                  ['number', 'Número'],
                  ['date', 'Data'],
                  ['tel', 'Telefone'],
                  ['search', 'Pesquisa'],
                  ['url', 'URL'],
                  ['checkbox', 'Caixa de seleção'],
                  ['radio', 'Botão de opção'],
                  ['submit', 'Enviar'],
                  ['reset', 'Limpar'],
                  ['button', 'Botão'],
                  ['hidden', 'Oculto'],
                  ['file', 'Arquivo']
                ]}
                onCommit={(v) => applyAttr('type', v, 'Formulário: type')}
              />
            </div>
          )}
        </div>
        <div className="insp-group">
          {['form', 'input', 'textarea', 'select', 'button'].includes(tag) && (
            <div className="insp-field w-130">
              <label>Classe</label>
              <DraftInput value={attrs.class ?? ''} onCommit={(v) => applyAttr('class', v, 'Formulário: classe')} />
            </div>
          )}
          {tag === 'form' && (
            <>
              <div className="insp-field w-160">
                <label>Ação (action)</label>
                <DraftInput value={attrs.action ?? ''} onCommit={(v) => applyAttr('action', v, 'Formulário: action')} />
              </div>
              <div className="insp-field w-90">
                <label>Método</label>
                <SelectInput
                  value={(attrs.method ?? 'get').toLowerCase()}
                  ariaLabel="Método do formulário"
                  options={[
                    ['get', 'GET'],
                    ['post', 'POST']
                  ]}
                  onCommit={(v) => applyAttr('method', v, 'Formulário: method')}
                />
              </div>
            </>
          )}
          {(tag === 'input' || tag === 'textarea') && (
            <div className="insp-field w-160">
              <label>Dica (placeholder)</label>
              <DraftInput
                value={attrs.placeholder ?? ''}
                onCommit={(v) => applyAttr('placeholder', v, 'Formulário: placeholder')}
              />
            </div>
          )}
          {(tag === 'input' || tag === 'select' || tag === 'textarea') && (
            <div className="insp-field w-90">
              <label>Obrigatório</label>
              <label className="check-row" style={{ minHeight: 26 }}>
                <input
                  type="checkbox"
                  checked={el.hasAttribute('required')}
                  onChange={(e) => apply((node) => node.toggleAttribute('required', e.target.checked), 'Formulário: obrigatório')}
                />
                required
              </label>
            </div>
          )}
        </div>
      </div>
    )
  } else if (variant === 'media') {
    const isEmbedded = ['video', 'audio'].includes(tag)
    const applyAttr = (name: string, value: string, label: string): void => {
      apply((node) => setAttr(node, name, value.trim() === '' ? null : value.trim()), label, `media:${name}`)
    }
    body = (
      <div className="insp-grid">
        <div className="insp-group">
          <div className="insp-field w-200">
            <label>Origem (src)</label>
            <DraftInput value={attrs.src ?? ''} onCommit={(v) => applyAttr('src', v, 'Mídia: src')} />
          </div>
          <div className="insp-field w-160">
            <label>Tipo MIME (type)</label>
            <DraftInput value={attrs.type ?? ''} onCommit={(v) => applyAttr('type', v, 'Mídia: type')} />
          </div>
          <div className="insp-field w-160">
            <label>Título / alternativo</label>
            <DraftInput
              value={attrs.title ?? attrs.alt ?? ''}
              onCommit={(v) =>
                apply(
                  (node) => setAttr(node, node.hasAttribute('alt') ? 'alt' : 'title', v.trim() || null),
                  'Mídia: título',
                  'media:title'
                )
              }
            />
          </div>
        </div>
        <div className="insp-group">
          <div className="insp-field w-70">
            <label>Largura</label>
            <DraftInput value={attrs.width ?? ''} inputMode="numeric" onCommit={(v) => applyAttr('width', v, 'Mídia: largura')} />
          </div>
          <div className="insp-field w-70">
            <label>Altura</label>
            <DraftInput value={attrs.height ?? ''} inputMode="numeric" onCommit={(v) => applyAttr('height', v, 'Mídia: altura')} />
          </div>
          <div className="insp-field w-130">
            <label>Nome (name)</label>
            <DraftInput value={attrs.name ?? ''} onCommit={(v) => applyAttr('name', v, 'Mídia: name')} />
          </div>
          {isEmbedded && (
            <div className="insp-field">
              <label>Reprodução</label>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', height: 26 }}>
                {(
                  [
                    ['controls', 'Controles'],
                    ['autoplay', 'Auto'],
                    ['loop', 'Loop'],
                    ['muted', 'Mudo']
                  ] as Array<[string, string]>
                ).map(([attrName, label]) => (
                  <label key={attrName} className="check-row" style={{ minHeight: 26, padding: 0, whiteSpace: 'nowrap' }}>
                    <input
                      type="checkbox"
                      checked={el.hasAttribute(attrName)}
                      onChange={(e) =>
                        apply((node) => node.toggleAttribute(attrName, e.target.checked), `Mídia: ${attrName}`)
                      }
                    />
                    {label}
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    )
  } else if (variant === 'frame') {
    const isFrame = tag === 'frame'
    const applyAttr = (name: string, value: string, label: string): void => {
      apply((node) => setAttr(node, name, value.trim() === '' ? null : value.trim()), label, `frame:${name}`)
    }
    body = (
      <div className="insp-grid">
        {isFrame ? (
          <>
            <div className="insp-group">
              <div className="insp-field w-200">
                <label>Origem (src)</label>
                <DraftInput value={attrs.src ?? ''} onCommit={(v) => applyAttr('src', v, 'Quadro: src')} />
              </div>
              <div className="insp-field w-130">
                <label>Nome (name)</label>
                <DraftInput value={attrs.name ?? ''} onCommit={(v) => applyAttr('name', v, 'Quadro: name')} />
              </div>
              <div className="insp-field w-90">
                <label>Rolagem</label>
                <SelectInput
                  value={attrs.scrolling ?? 'auto'}
                  ariaLabel="Rolagem do quadro"
                  options={[
                    ['auto', 'Automática'],
                    ['yes', 'Sim'],
                    ['no', 'Não']
                  ]}
                  onCommit={(v) => applyAttr('scrolling', v, 'Quadro: scrolling')}
                />
              </div>
            </div>
            <div className="insp-group">
              <div className="insp-field w-160">
                <label>Título (title)</label>
                <DraftInput value={attrs.title ?? ''} onCommit={(v) => applyAttr('title', v, 'Quadro: title')} />
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="insp-group">
              <div className="insp-field w-160">
                <label>Linhas (rows)</label>
                <DraftInput value={attrs.rows ?? ''} placeholder="50%,50%" onCommit={(v) => applyAttr('rows', v, 'Frameset: rows')} />
              </div>
              <div className="insp-field w-160">
                <label>Colunas (cols)</label>
                <DraftInput value={attrs.cols ?? ''} placeholder="150,50%" onCommit={(v) => applyAttr('cols', v, 'Frameset: cols')} />
              </div>
              <div className="insp-field w-90">
                <label>Bordas</label>
                <SelectInput
                  value={attrs.frameborder ?? '1'}
                  ariaLabel="Bordas do frameset"
                  options={[
                    ['1', 'Sim'],
                    ['0', 'Não']
                  ]}
                  onCommit={(v) => applyAttr('frameborder', v, 'Frameset: frameborder')}
                />
              </div>
            </div>
            <div className="insp-group">
              <div className="insp-field w-90">
                <label>Espessura</label>
                <DraftInput value={attrs.border ?? ''} placeholder="1" inputMode="numeric" onCommit={(v) => applyAttr('border', v, 'Frameset: border')} />
              </div>
            </div>
          </>
        )}
      </div>
    )
  } else if (variant === 'text') {
    const isAnchor = tag === 'a'
    const aChild = !isAnchor && el.children.length === 1 && el.children[0].tagName === 'A' ? el.children[0] : null
    const anchor = isAnchor ? el : aChild
    const linkHref = anchor?.getAttribute('href') ?? ''
    const linkTarget = anchor?.getAttribute('target') ?? ''
    const applyLink = (href: string, target: string): void => {
      apply(
        (node, doc) => {
          const clean = href.trim()
          const nodeIsA = node.tagName.toLowerCase() === 'a'
          const childA = !nodeIsA && node.children.length === 1 && node.children[0].tagName === 'A' ? node.children[0] : null
          const current = nodeIsA ? node : childA
          if (!clean) {
            if (nodeIsA) unwrapElement(node)
            else if (childA) unwrapElement(childA)
            return
          }
          if (current) {
            current.setAttribute('href', clean)
            if (target) current.setAttribute('target', target)
            else current.removeAttribute('target')
            return
          }
          const a = doc.createElement('a')
          a.setAttribute('href', clean)
          if (target) a.setAttribute('target', target)
          while (node.firstChild) a.appendChild(node.firstChild)
          node.appendChild(a)
        },
        'Texto: link',
        'text:link'
      )
    }
    const textAlign = style['text-align'] ?? ''
    const isBold =
      style['font-weight'] === 'bold' || ['strong', 'b'].includes(tag) || toInt(style['font-weight'], 0) >= 600
    const isItalic = style['font-style'] === 'italic' || ['em', 'i'].includes(tag)
    const toggleBold = (): void => {
      apply(
        (node) => {
          const t = node.tagName.toLowerCase()
          if (['strong', 'b'].includes(t)) unwrapElement(node)
          else setStyleProperty(node, 'font-weight', isBold ? 'normal' : 'bold')
        },
        'Texto: negrito'
      )
    }
    const toggleItalic = (): void => {
      apply(
        (node) => {
          const t = node.tagName.toLowerCase()
          if (['em', 'i'].includes(t)) unwrapElement(node)
          else setStyleProperty(node, 'font-style', isItalic ? 'normal' : 'italic')
        },
        'Texto: itálico'
      )
    }
    const setAlign = (value: string): void => {
      apply(
        (node) => setStyleProperty(node, 'text-align', textAlign === value ? '' : value),
        'Texto: alinhamento',
        'prop:text-align'
      )
    }
    const isLayer = style.position === 'absolute' || style.position === 'fixed'
    body = (
      <div className="insp-grid">
        <div className="insp-group">
          <div className="insp-field w-130">
            <label>Fonte</label>
            <SelectInput
              value={style['font-family'] ?? ''}
              ariaLabel="Fonte"
              options={FONT_OPTIONS}
              onCommit={(v) => apply((node) => setStyleProperty(node, 'font-family', v), 'Texto: fonte', 'prop:font-family')}
            />
          </div>
          <div className="insp-field w-90">
            <label>Tamanho</label>
            <SelectInput
              value={style['font-size'] ?? ''}
              ariaLabel="Tamanho da fonte"
              options={SIZE_OPTIONS}
              onCommit={(v) => apply((node) => setStyleProperty(node, 'font-size', v), 'Texto: tamanho', 'prop:font-size')}
            />
          </div>
          <div className="insp-field">
            <label>Estilo</label>
            <div className="insp-check-group">
              <button
                type="button"
                className={`btn icon${isBold ? ' active' : ''}`}
                title={isBold ? 'Remover negrito' : 'Aplicar negrito'}
                aria-pressed={isBold}
                onClick={toggleBold}
              >
                <Bold size={14} />
              </button>
              <button
                type="button"
                className={`btn icon${isItalic ? ' active' : ''}`}
                title={isItalic ? 'Remover itálico' : 'Aplicar itálico'}
                aria-pressed={isItalic}
                onClick={toggleItalic}
              >
                <Italic size={14} />
              </button>
            </div>
          </div>
          <div className="insp-field w-130">
            <label>Cor do texto</label>
            <ColorInput
              value={style.color ?? ''}
              title="Cor do texto"
              onCommit={(v) => apply((node) => setStyleProperty(node, 'color', v), 'Texto: cor', 'prop:color')}
            />
          </div>
          <div className="insp-field w-130">
            <label>Cor de fundo</label>
            <ColorInput
              value={style['background-color'] ?? ''}
              title="Cor de fundo do elemento"
              onCommit={(v) =>
                apply((node) => setStyleProperty(node, 'background-color', v), 'Texto: cor de fundo', 'prop:background-color')
              }
            />
          </div>
        </div>
        <div className="insp-group">
          <div className="insp-field">
            <label>Alinhamento</label>
            <div className="insp-check-group">
              {(
                [
                  ['left', 'Alinhar à esquerda', AlignLeft],
                  ['center', 'Centralizar', AlignCenter],
                  ['right', 'Alinhar à direita', AlignRight],
                  ['justify', 'Justificar', AlignJustify]
                ] as Array<[string, string, typeof AlignLeft]>
              ).map(([value, title, Icon]) => (
                <button
                  key={value}
                  type="button"
                  className={`btn icon${textAlign === value ? ' active' : ''}`}
                  title={title}
                  aria-pressed={textAlign === value}
                  onClick={() => setAlign(value)}
                >
                  <Icon size={14} />
                </button>
              ))}
            </div>
          </div>
          <div className="insp-field w-160">
            <label>Link</label>
            <DraftInput value={linkHref} placeholder="https://... (envolve o conteúdo)" onCommit={(v) => applyLink(v, linkTarget)} />
          </div>
          <div className="insp-field w-110">
            <label>Destino do link</label>
            <SelectInput value={linkTarget} ariaLabel="Destino do link" options={TARGET_OPTIONS} onCommit={(v) => applyLink(linkHref, v)} />
          </div>
          {anchor && (
            <div className="insp-field" style={{ paddingBottom: 2 }}>
              <span className="tag-pill accent">
                <Link2 size={11} /> &lt;a&gt; vinculado
              </span>
            </div>
          )}
        </div>
        <div className="insp-group">
          <div className="insp-field w-90">
            <label>ID</label>
            <DraftInput value={attrs.id ?? ''} onCommit={(v) => apply((node) => setAttr(node, 'id', v.trim() || null), 'Texto: id', 'text:id')} />
          </div>
          <div className="insp-field w-110">
            <label>Classe</label>
            <DraftInput value={attrs.class ?? ''} onCommit={(v) => apply((node) => setAttr(node, 'class', v.trim() || null), 'Texto: classe', 'text:class')} />
          </div>
        </div>
        {isLayer && (
          <div className="insp-group">
            <div className="insp-field" style={{ paddingBottom: 3 }}>
              <span className="tag-pill accent">
                <Layers size={11} /> Camada AP
              </span>
            </div>
            {(
              [
                ['left', 'X (left)'],
                ['top', 'Y (top)'],
                ['width', 'Largura'],
                ['height', 'Altura'],
                ['z-index', 'Z-index']
              ] as Array<[string, string]>
            ).map(([prop, label]) => (
              <div className="insp-field w-70" key={prop}>
                <label>{label}</label>
                <DraftInput
                  value={style[prop] ?? ''}
                  placeholder={prop === 'z-index' ? 'auto' : 'px'}
                  onCommit={(v) => apply((node) => setStyleProperty(node, prop, v.trim()), `Camada: ${prop}`, `layer:${prop}`)}
                />
              </div>
            ))}
            <div className="insp-field w-90">
              <label>Visibilidade</label>
              <SelectInput
                value={style.visibility ?? 'visible'}
                ariaLabel="Visibilidade da camada"
                options={[
                  ['visible', 'Visível'],
                  ['hidden', 'Oculta']
                ]}
                onCommit={(v) => apply((node) => setStyleProperty(node, 'visibility', v), 'Camada: visibilidade')}
              />
            </div>
          </div>
        )}
      </div>
    )
  } else {
    // Genérico (elementos diversos dentro do body)
    body = (
      <div className="insp-grid">
        <div className="insp-group">
          <div className="insp-field w-130">
            <label>ID</label>
            <DraftInput value={attrs.id ?? ''} onCommit={(v) => apply((node) => setAttr(node, 'id', v.trim() || null), 'Elemento: id', 'generic:id')} />
          </div>
          <div className="insp-field w-130">
            <label>Classe</label>
            <DraftInput value={attrs.class ?? ''} onCommit={(v) => apply((node) => setAttr(node, 'class', v.trim() || null), 'Elemento: classe', 'generic:class')} />
          </div>
          <div className="insp-field w-160">
            <label>Título (title)</label>
            <DraftInput value={attrs.title ?? ''} onCommit={(v) => apply((node) => setAttr(node, 'title', v.trim() || null), 'Elemento: title', 'generic:title')} />
          </div>
        </div>
        <div className="insp-group">
          <div className="insp-field w-130">
            <label>Cor do texto</label>
            <ColorInput
              value={style.color ?? ''}
              title="Cor do texto"
              onCommit={(v) => apply((node) => setStyleProperty(node, 'color', v), 'Elemento: cor', 'prop:color')}
            />
          </div>
          <div className="insp-field w-130">
            <label>Cor de fundo</label>
            <ColorInput
              value={style['background-color'] ?? ''}
              title="Cor de fundo"
              onCommit={(v) => apply((node) => setStyleProperty(node, 'background-color', v), 'Elemento: cor de fundo', 'prop:background-color')}
            />
          </div>
          {styleField('Largura', 'width', 'w-90', 'auto')}
          {styleField('Altura', 'height', 'w-90', 'auto')}
        </div>
      </div>
    )
  }

  return (
    <section className="inspector" aria-label="Inspetor de Propriedades">
      {header}
      <div className="inspector-body">{body}</div>
    </section>
  )
}
