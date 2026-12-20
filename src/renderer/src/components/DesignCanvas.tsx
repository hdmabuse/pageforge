import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Code2, Columns2, Columns3, Frame, Minus, Plus, Rows2, Rows3 } from 'lucide-react'
import { activeTabOf, useStore } from '../store/editorStore'
import { refs, type DesignApi } from '../lib/refs'
import { getElementByPath, getElementPath, serializeHtmlDocument } from '../lib/htmlDom'
import { dirname, escapeAttr } from '../lib/util'

interface OverlayRect {
  left: number
  top: number
  width: number
  height: number
}

interface OverlayState {
  rect: OverlayRect
  tag: string
  path: number[]
  canResize: boolean
  /** Verdadeiro quando o elemento selecionado é uma tabela ou está dentro de uma. */
  tableRelated: boolean
}

function rangeAnchorElement(range: Range): Element | null {
  const node = range.startContainer
  if (node.nodeType === Node.ELEMENT_NODE) return node as Element
  if (node.nodeType === Node.TEXT_NODE) return node.parentElement
  return null
}

/** Verdadeiro se o intervalo está diretamente dentro de um contêiner estrutural (tbody, tr, ul…). */
function isStructuralRange(range: Range): boolean {
  const el = rangeAnchorElement(range)
  return !!el && STRUCTURAL_TAGS.has(el.tagName.toLowerCase())
}

/** Range (recolhido) no fim do conteúdo de um contêiner ou logo após um elemento. */
function anchorRangeFor(doc: Document, el: Element): Range {
  const caret = doc.createRange()
  const tag = el.tagName.toLowerCase()
  if (CARET_CONTAINER_TAGS.has(tag)) {
    caret.selectNodeContents(el)
    caret.collapse(false)
  } else if (STRUCTURAL_TAGS.has(tag)) {
    const jump = el.closest(STRUCTURAL_JUMP_SELECTOR) ?? el
    caret.setStartAfter(jump)
    caret.collapse(true)
  } else {
    caret.setStartAfter(el)
    caret.collapse(true)
  }
  return caret
}

type ResizeKind = 'img' | 'table'

interface DragState {
  kind: ResizeKind
  path: number[]
  startX: number
  startY: number
  startW: number
  startH: number
  startRect: OverlayRect
}

const INTERACTIVE_SELECTOR = 'input, select, textarea, button, object, embed, applet, audio, video, iframe'

/**
 * Elementos estruturais que NÃO podem receber conteúdo arbitrário diretamente (filhos de
 * tabela, listas e selects). Um intervalo "recolhido" dentro deles é apenas uma posição de
 * passagem do navegador — nunca deve virar seleção nem âncora de inserção.
 */
const STRUCTURAL_TAGS = new Set(['table', 'thead', 'tbody', 'tfoot', 'tr', 'colgroup', 'ul', 'ol', 'dl', 'select', 'optgroup', 'datalist'])
const STRUCTURAL_JUMP_SELECTOR = 'table, ul, ol, dl, select'

/**
 * Elementos que podem receber conteúdo editável no fim (âncora de inserção quando não há
 * cursor salvo). Para os demais (tabela, linha, lista, imagem, campos etc.) a inserção
 * acontece logo APÓS o elemento, preservando a validade do HTML.
 */
const CARET_CONTAINER_TAGS = new Set([
  'body', 'div', 'section', 'article', 'main', 'header', 'footer', 'nav', 'aside', 'blockquote', 'li', 'td', 'th',
  'dd', 'figure', 'figcaption', 'form', 'fieldset', 'address', 'center', 'details', 'p', 'h1', 'h2', 'h3', 'h4', 'h5',
  'h6', 'span', 'label', 'a', 'pre', 'caption', 'legend'
])

/** Elementos de bloco que não podem ficar dentro de <p>/títulos sem que o parser feche o contêiner. */
const BLOCK_TAGS = new Set([
  'address', 'article', 'aside', 'blockquote', 'center', 'details', 'div', 'dl', 'fieldset', 'figcaption', 'figure',
  'footer', 'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hr', 'main', 'menu', 'nav', 'ol', 'p', 'pre',
  'section', 'table', 'ul'
])

function tableRows(table: Element): Element[] {
  return Array.from(table.querySelectorAll('tr')).filter((tr) => tr.closest('table') === table)
}

function rowCells(tr: Element): Element[] {
  return Array.from(tr.children).filter((c) => c.tagName === 'TD' || c.tagName === 'TH')
}

function emptyCell(doc: Document, like: Element): Element {
  const tag = like.tagName === 'TH' ? 'th' : 'td'
  const cell = doc.createElement(tag)
  cell.innerHTML = '&nbsp;'
  return cell
}

function addTableRow(table: Element, doc: Document): void {
  const rows = tableRows(table)
  if (rows.length === 0) {
    const tr = doc.createElement('tr')
    tr.appendChild(emptyCell(doc, doc.createElement('td')))
    const host = table.querySelector('tbody') ?? table
    host.appendChild(tr)
    return
  }
  const last = rows[rows.length - 1]
  const clone = last.cloneNode(true) as Element
  for (const cell of rowCells(clone)) {
    cell.innerHTML = '&nbsp;'
    cell.removeAttribute('colspan')
    cell.removeAttribute('rowspan')
  }
  last.parentElement?.appendChild(clone)
}

function removeTableRow(table: Element): void {
  const rows = tableRows(table)
  if (rows.length <= 1) return
  rows[rows.length - 1].remove()
}

function addTableColumn(table: Element, doc: Document): void {
  const rows = tableRows(table)
  for (const row of rows) {
    const cells = rowCells(row)
    const like = cells[cells.length - 1] ?? doc.createElement('td')
    row.appendChild(emptyCell(doc, like))
  }
}

function removeTableColumn(table: Element): void {
  const rows = tableRows(table)
  if (!rows.some((row) => rowCells(row).length > 1)) return
  for (const row of rows) {
    const cells = rowCells(row)
    if (cells.length > 1) cells[cells.length - 1].remove()
  }
}

/** Converte o diretório de um arquivo em URL file:// (para a tag <base> de pré-visualização). */
function directoryFileUrl(filePath: string): string {
  const dir = dirname(filePath).replace(/\\/g, '/')
  const encoded = dir
    .split('/')
    .map((seg, i) => (i === 0 && /^[A-Za-z]:$/.test(seg) ? seg : encodeURIComponent(seg)))
    .join('/')
  if (dir.startsWith('//')) return `file:${encoded.replace(/\/+$/, '')}/`
  const prefix = /^[A-Za-z]:/.test(dir) ? 'file:///' : 'file://'
  return `${prefix}${encoded.replace(/\/+$/, '')}/`
}

/**
 * Prepara o HTML para o iframe de design injetando uma tag <base> que aponta para a pasta
 * do documento salvo. Assim imagens e links relativos (inclusive de arquivos Markdown)
 * aparecem corretamente no modo Design. A tag é removida na serialização e nunca entra no
 * HTML do documento.
 */
function htmlForDesignFrame(html: string, filePath: string | null): string {
  if (!filePath) return html
  const baseTag = `<base data-pf-preview-base href="${escapeAttr(directoryFileUrl(filePath))}">`
  if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, (match) => `${match}${baseTag}`)
  return html
}

export function DesignCanvas(): React.JSX.Element {
  const html = useStore((s) => activeTabOf(s)?.html ?? '')
  const filePath = useStore((s) => activeTabOf(s)?.filePath ?? null)
  const selectionPathJson = useStore((s) => JSON.stringify(activeTabOf(s)?.selection?.path ?? null))
  const selectionKey = useStore((s) => activeTabOf(s)?.selection?.key ?? 0)
  const selectionOrigin = useStore((s) => activeTabOf(s)?.selection?.origin ?? null)

  // Documentos com frameset não são renderizados no iframe de design (os quadros apontam para
  // arquivos externos e não são editáveis visualmente); mostramos um painel explicativo.
  const framesetDoc = useMemo(() => /<frameset[\s>]/i.test(html), [html])
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const [srcdoc, setSrcdoc] = useState<string>(() => {
    const initialTab = activeTabOf(useStore.getState())
    return htmlForDesignFrame(initialTab?.html ?? '', initialTab?.filePath ?? null)
  })
  const filePathRef = useRef<string | null>(filePath)
  filePathRef.current = filePath
  const prevFilePathRef = useRef<string | null>(filePath)
  const [overlay, setOverlay] = useState<OverlayState | null>(null)
  const [isFrameset, setIsFrameset] = useState(false)

  const lastEmittedRef = useRef<string | null>(null)
  const loadedHtmlRef = useRef<string>(html)
  const savedRangeRef = useRef<Range | null>(null)
  const emitTimerRef = useRef<number | null>(null)
  const overlayRafRef = useRef<number | null>(null)
  const selRafRef = useRef<number | null>(null)
  const suppressSelectionUntilRef = useRef<number>(0)
  const boundWinRef = useRef<Window | null>(null)
  const dragRef = useRef<DragState | null>(null)

  // ------------------------------------------------------------------
  // Serialização / emissão para o store
  // ------------------------------------------------------------------
  const serializeFrame = useCallback((): string | null => {
    const doc = iframeRef.current?.contentDocument
    if (!doc || !doc.documentElement) return null
    try {
      // Remove temporariamente a tag <base> injetada apenas para pré-visualização.
      const baseEl = doc.querySelector('base[data-pf-preview-base]')
      if (baseEl && baseEl.parentNode) {
        const parent = baseEl.parentNode
        const next = baseEl.nextSibling
        parent.removeChild(baseEl)
        try {
          return serializeHtmlDocument(doc)
        } finally {
          parent.insertBefore(baseEl, next)
        }
      }
      return serializeHtmlDocument(doc)
    } catch {
      return null
    }
  }, [])

  const emitNow = useCallback((): void => {
    if (emitTimerRef.current != null) {
      window.clearTimeout(emitTimerRef.current)
      emitTimerRef.current = null
    }
    const value = serializeFrame()
    if (value == null) return
    lastEmittedRef.current = value
    loadedHtmlRef.current = value
    const state = useStore.getState()
    const tab = activeTabOf(state)
    if (!tab || value === tab.html) return
    state.setHtml(value, 'Design', { coalesceKey: `design:${tab.id}`, icon: 'edit' })
  }, [serializeFrame])

  const scheduleEmit = useCallback((): void => {
    if (emitTimerRef.current != null) window.clearTimeout(emitTimerRef.current)
    emitTimerRef.current = window.setTimeout(() => {
      emitTimerRef.current = null
      emitNow()
    }, 200)
  }, [emitNow])

  // ------------------------------------------------------------------
  // Overlay de seleção (destacado por cima do iframe, sem poluir o DOM da página)
  // ------------------------------------------------------------------
  const updateOverlay = useCallback((): void => {
    const iframe = iframeRef.current
    const doc = iframe?.contentDocument
    if (!iframe || !doc || !doc.body) {
      setOverlay(null)
      return
    }
    const state = useStore.getState()
    const tab = activeTabOf(state)
    const sel = tab?.selection
    if (!sel || sel.path === null || sel.path.length === 0) {
      setOverlay(null)
      return
    }
    const el = getElementByPath(doc, sel.path)
    if (!el) {
      setOverlay(null)
      return
    }
    const r = el.getBoundingClientRect()
    if (r.width === 0 && r.height === 0) {
      setOverlay(null)
      return
    }
    const tag = el.tagName.toLowerCase()
    const canResize = tag === 'img' || tag === 'table'
    // A barra rápida da tabela aparece para a própria tabela ou partes dela (células, linhas…),
    // mas não para outros elementos que estejam dentro de uma célula (ex.: uma imagem).
    const tableRelated = tag !== 'img' && (tag === 'table' || !!el.closest('table'))
    const next: OverlayState = {
      rect: { left: r.left, top: r.top, width: r.width, height: r.height },
      tag,
      path: sel.path,
      canResize,
      tableRelated
    }
    setOverlay((prev) => {
      if (
        prev &&
        prev.tag === next.tag &&
        prev.canResize === next.canResize &&
        prev.tableRelated === next.tableRelated &&
        prev.path.join(',') === next.path.join(',') &&
        Math.abs(prev.rect.left - next.rect.left) < 0.5 &&
        Math.abs(prev.rect.top - next.rect.top) < 0.5 &&
        Math.abs(prev.rect.width - next.rect.width) < 0.5 &&
        Math.abs(prev.rect.height - next.rect.height) < 0.5
      ) {
        return prev
      }
      return next
    })
  }, [])

  const scheduleOverlayUpdate = useCallback((): void => {
    if (overlayRafRef.current != null) return
    overlayRafRef.current = window.requestAnimationFrame(() => {
      overlayRafRef.current = null
      updateOverlay()
    })
  }, [updateOverlay])

  // ------------------------------------------------------------------
  // Seleção vinda do DOM de design
  // ------------------------------------------------------------------
  const selectExplicit = useCallback((el: Element): void => {
    const iframe = iframeRef.current
    const doc = iframe?.contentDocument
    if (!doc) return
    const tag = el.tagName.toLowerCase()
    if (tag === 'html' || tag === 'head') return
    const root = doc.body ?? doc.documentElement
    if (!root.contains(el) && el !== root) return
    const path = getElementPath(el, doc)
    if (!path) return
    suppressSelectionUntilRef.current = performance.now() + 350
    const state = useStore.getState()
    state.setFocusArea('design')
    state.selectElementPath(path, 'design')
    scheduleOverlayUpdate()
  }, [scheduleOverlayUpdate])

  const updateSelectionFromDom = useCallback((): void => {
    if (performance.now() < suppressSelectionUntilRef.current) return
    const iframe = iframeRef.current
    const doc = iframe?.contentDocument
    const win = iframe?.contentWindow
    if (!doc || !win) return
    const sel = win.getSelection()
    let el: Element | null = null
    let liveRange: Range | null = null
    if (sel && sel.rangeCount > 0) {
      liveRange = sel.getRangeAt(0)
      const node = sel.anchorNode
      if (node) {
        if (node.nodeType === Node.TEXT_NODE) el = node.parentElement
        else if (node.nodeType === Node.ELEMENT_NODE) el = node as Element
      }
    }
    if (!el || !liveRange) return
    // Posição de passagem do navegador entre células/linhas/itens (tbody, tr, ul…): não é uma
    // seleção real do usuário; ignora para não sobrescrever a seleção atual.
    if (isStructuralRange(liveRange)) return
    savedRangeRef.current = liveRange.cloneRange()
    const tag = el.tagName.toLowerCase()
    if (tag === 'html' || tag === 'head') return
    const root = doc.body ?? doc.documentElement
    if (!root.contains(el)) return
    const path = getElementPath(el, doc)
    if (!path) return
    const state = useStore.getState()
    state.setFocusArea('design')
    state.selectElementPath(path, 'design')
    scheduleOverlayUpdate()
  }, [scheduleOverlayUpdate])

  const scheduleSelectionUpdate = useCallback((): void => {
    if (selRafRef.current != null) return
    selRafRef.current = window.requestAnimationFrame(() => {
      selRafRef.current = null
      updateSelectionFromDom()
    })
  }, [updateSelectionFromDom])

  // ------------------------------------------------------------------
  // Carregamento do iframe e listeners do documento
  // ------------------------------------------------------------------
  const handleLoad = useCallback((): void => {
    const iframe = iframeRef.current
    const doc = iframe?.contentDocument
    const win = iframe?.contentWindow
    if (!iframe || !doc || !win) return
    savedRangeRef.current = null
    const hasFrameset = !!doc.querySelector('frameset')
    setIsFrameset(hasFrameset)
    try {
      if (!hasFrameset) doc.designMode = 'on'
    } catch {
      /* alguns documentos podem recusar designMode */
    }

    const captureSelection = (): void => {
      const curIframe = iframeRef.current
      const curDoc = curIframe?.contentDocument
      const curWin = curIframe?.contentWindow
      if (!curDoc || !curWin) return
      const s = curWin.getSelection()
      if (s && s.rangeCount > 0) {
        const r = s.getRangeAt(0)
        if (curDoc.contains(r.startContainer) && !isStructuralRange(r)) savedRangeRef.current = r.cloneRange()
      }
    }

    const onInput = (): void => {
      // Garante que o cursor atual (após a digitação) fique salvo para inserções da barra Inserir.
      captureSelection()
      scheduleEmit()
    }

    const onKeyDown = (e: KeyboardEvent): void => {
      const mod = e.ctrlKey || e.metaKey
      const key = e.key.toLowerCase()
      if (mod && key === 'z') {
        e.preventDefault()
        const st = useStore.getState()
        if (e.shiftKey) st.redo()
        else st.undo()
        return
      }
      if (mod && key === 'y') {
        e.preventDefault()
        useStore.getState().redo()
        return
      }
      if (mod && key === 's') {
        e.preventDefault()
        void useStore.getState().saveActive()
        return
      }
      if (e.key === 'F5') {
        e.preventDefault()
        void useStore.getState().previewActive()
      }
    }

    const onClick = (e: MouseEvent): void => {
      const t = e.target as Element | null
      if (!t || typeof t.closest !== 'function') return
      const link = t.closest('a[href], area[href]')
      if (link) e.preventDefault()
      const interactive = t.closest(INTERACTIVE_SELECTOR)
      if (interactive) {
        e.preventDefault()
        e.stopPropagation()
        selectExplicit(interactive)
      }
    }

    const onMouseDown = (e: MouseEvent): void => {
      const t = e.target as Element | null
      if (!t || typeof t.closest !== 'function') return
      const interactive = t.closest('input, select, textarea, button, object, embed, applet, audio, video, iframe')
      if (interactive) {
        e.preventDefault()
        e.stopPropagation()
        selectExplicit(interactive)
      }
    }

    const onMouseUp = (e: MouseEvent): void => {
      const t = e.target as Element | null
      if (t && typeof t.closest === 'function') {
        const interactive = t.closest('input, select, textarea, button, object, embed, applet, audio, video, iframe')
        if (interactive) {
          selectExplicit(interactive)
          return
        }
        if (t.tagName === 'IMG') {
          selectExplicit(t)
          return
        }
      }
      scheduleSelectionUpdate()
    }

    const onSelectionChange = (): void => {
      const sel = win.getSelection()
      if (sel && sel.rangeCount > 0) {
        const r = sel.getRangeAt(0)
        if (doc.contains(r.startContainer) && !isStructuralRange(r)) savedRangeRef.current = r.cloneRange()
      }
      if (performance.now() < suppressSelectionUntilRef.current) return
      scheduleSelectionUpdate()
    }

    const onScroll = (): void => {
      scheduleOverlayUpdate()
    }

    const onDrop = (): void => {
      window.setTimeout(() => {
        emitNow()
        scheduleOverlayUpdate()
        scheduleSelectionUpdate()
      }, 40)
    }

    const onSubmit = (e: Event): void => {
      e.preventDefault()
    }

    doc.addEventListener('input', onInput)
    doc.addEventListener('keydown', onKeyDown, true)
    doc.addEventListener('click', onClick, true)
    doc.addEventListener('mousedown', onMouseDown, true)
    doc.addEventListener('mouseup', onMouseUp, true)
    doc.addEventListener('selectionchange', onSelectionChange)
    doc.addEventListener('scroll', onScroll, true)
    doc.addEventListener('drop', onDrop, true)
    doc.addEventListener('submit', onSubmit, true)

    // Listeners de janela são registrados uma única vez por contentWindow.
    if (boundWinRef.current !== win) {
      boundWinRef.current = win
      win.addEventListener('blur', () => {
        // Ao sair do iframe (ex.: abrir um diálogo da barra Inserir), o navegador pode
        // reposicionar a seleção interna; guardamos o cursor válido antes que isso aconteça.
        captureSelection()
        emitNow()
      })
      win.addEventListener('resize', () => scheduleOverlayUpdate())
    }

    // Estado inicial: foco, rolagem até a seleção e overlay.
    const state = useStore.getState()
    const tab = activeTabOf(state)
    const sel = tab?.selection

    // Âncora de inserção padrão após cada recarga: fim do elemento selecionado (se ele
    // puder conter conteúdo) ou logo após ele (tabelas, linhas, imagens, campos etc.).
    if (sel && sel.path && (sel.path.length > 0 || sel.tag === 'body')) {
      const selectedEl = getElementByPath(doc, sel.path)
      if (selectedEl) {
        try {
          savedRangeRef.current = anchorRangeFor(doc, selectedEl).cloneRange()
        } catch {
          /* ignore */
        }
      }
    }

    if (sel && sel.origin !== 'design' && sel.path && sel.path.length > 0) {
      const el = getElementByPath(doc, sel.path)
      el?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }
    scheduleOverlayUpdate()

    // Foco automático no design quando o modo ativo é Design e nada mais está em edição.
    const active = document.activeElement as HTMLElement | null
    const activeTag = active?.tagName?.toLowerCase() ?? ''
    const isEditable =
      activeTag === 'input' || activeTag === 'textarea' || activeTag === 'select' || !!active?.isContentEditable
    const inOverlayUi = !!active?.closest?.('.floating-panel, .modal, .dock, .inspector')
    if (tab?.focusArea === 'design' && !state.dialog && !isEditable && !inOverlayUi) {
      // Devolve o foco ao iframe apenas quando o elemento selecionado pode receber um cursor
      // (parágrafo, célula, div…). Sem isso, o foco automático colocaria o cursor no início do
      // documento e a seleção "pularia" para outro elemento após cada recarga.
      let allowFocus = true
      let caretRange: Range | null = null
      if (sel && sel.path && sel.path.length > 0) {
        const selectedEl = getElementByPath(doc, sel.path)
        const selectedTag = selectedEl?.tagName.toLowerCase() ?? ''
        allowFocus = !!selectedEl && CARET_CONTAINER_TAGS.has(selectedTag)
        if (allowFocus && selectedEl) caretRange = anchorRangeFor(doc, selectedEl)
      } else if (sel && sel.tag === 'body' && sel.path !== null) {
        caretRange = doc.createRange()
        caretRange.selectNodeContents(doc.body)
        caretRange.collapse(false)
      }
      if (allowFocus) {
        if (caretRange) {
          try {
            caretRange.collapse(false)
            suppressSelectionUntilRef.current = performance.now() + 350
            const frameSelection = win.getSelection()
            frameSelection?.removeAllRanges()
            frameSelection?.addRange(caretRange)
            savedRangeRef.current = caretRange.cloneRange()
          } catch {
            /* ignore */
          }
        }
        try {
          win.focus()
        } catch {
          /* ignore */
        }
      }
    }
  }, [emitNow, scheduleEmit, scheduleOverlayUpdate, scheduleSelectionUpdate, selectExplicit, updateSelectionFromDom])

  // ------------------------------------------------------------------
  // Sincroniza o HTML externo com o iframe
  // ------------------------------------------------------------------
  useEffect(() => {
    if (html === lastEmittedRef.current) {
      loadedHtmlRef.current = html
      return
    }
    if (html === loadedHtmlRef.current) return
    const timer = window.setTimeout(() => {
      lastEmittedRef.current = null
      loadedHtmlRef.current = html
      setSrcdoc(htmlForDesignFrame(html, filePathRef.current))
    }, 130)
    return () => window.clearTimeout(timer)
  }, [html])

  // Ao salvar como / abrir um arquivo com outro caminho, a tag <base> de pré-visualização muda:
  // recarrega o iframe para que imagens relativas continuem resolvendo a partir da nova pasta.
  useEffect(() => {
    if (prevFilePathRef.current === filePath) return
    prevFilePathRef.current = filePath
    const state = useStore.getState()
    const tab = activeTabOf(state)
    lastEmittedRef.current = null
    loadedHtmlRef.current = tab?.html ?? ''
    setSrcdoc(htmlForDesignFrame(tab?.html ?? '', filePath))
  }, [filePath])

  // ------------------------------------------------------------------
  // API imperativa para o store (inserções no modo Design)
  // ------------------------------------------------------------------
  const insertHtml = useCallback(
    (rawHtml: string): string | null => {
      const iframe = iframeRef.current
      const doc = iframe?.contentDocument
      const win = iframe?.contentWindow
      if (!iframe || !doc || !win || !doc.documentElement || !doc.body) return null
      if (doc.querySelector('frameset')) return null
      const sel = win.getSelection()
      let range: Range | null = null
      const rawLive =
        sel && sel.rangeCount > 0 && doc.contains(sel.getRangeAt(0).startContainer)
          ? sel.getRangeAt(0).cloneRange()
          : null
      const rawSaved =
        savedRangeRef.current && doc.contains(savedRangeRef.current.startContainer)
          ? savedRangeRef.current.cloneRange()
          : null
      // Intervalos em posições estruturais (tbody, tr, ul…) não são locais válidos de inserção.
      const liveRange = rawLive && !isStructuralRange(rawLive) ? rawLive : null
      const savedValid = rawSaved && !isStructuralRange(rawSaved) ? rawSaved : null
      // Com o foco fora do iframe (diálogos abertos), a seleção viva pode ter sido
      // recolhida pelo navegador; nesse caso damos preferência ao cursor salvo.
      if (doc.hasFocus()) range = liveRange ?? savedValid
      else range = savedValid ?? liveRange
      if (!range) {
        range = doc.createRange()
        // Sem cursor conhecido: insere no fim do body.
        range.selectNodeContents(doc.body)
        range.collapse(false)
      }
      try {
        const fragment = range.createContextualFragment(rawHtml)
        const lastNode = fragment.lastChild
        const firstElement = fragment.firstElementChild
        const firstIsBlock = !!firstElement && BLOCK_TAGS.has(firstElement.tagName.toLowerCase())
        const containerEl =
          range.startContainer.nodeType === Node.TEXT_NODE
            ? range.startContainer.parentElement
            : range.startContainer.nodeType === Node.ELEMENT_NODE
              ? (range.startContainer as Element)
              : null
        const paragraph = firstIsBlock ? (containerEl?.closest('p, h1, h2, h3, h4, h5, h6') ?? null) : null
        let handled = false

        // Inserir um bloco (tabela, título, div…) dentro de um parágrafo é HTML inválido:
        // o navegador fecharia o <p> sozinho ao reprocessar o documento, divergindo do código.
        // Aqui dividimos o parágrafo: o bloco entra depois dele e o texto restante vai para um novo <p>.
        if (paragraph && paragraph !== doc.body && doc.body.contains(paragraph) && paragraph.parentNode) {
          try {
            range.deleteContents()
            if (paragraph.contains(range.startContainer) || range.startContainer === paragraph) {
              const trailingRange = doc.createRange()
              trailingRange.setStart(range.startContainer, range.startOffset)
              trailingRange.setEnd(paragraph, paragraph.childNodes.length)
              const trailing = trailingRange.extractContents()
              const textLeft = (trailing.textContent ?? '').replace(/\u00a0/g, '').trim()
              const hasTrailing =
                textLeft !== '' ||
                !!trailing.querySelector('img, table, input, select, textarea, iframe, object, embed, video, audio, canvas, svg')
              const parent = paragraph.parentNode
              const reference = paragraph.nextSibling
              parent.insertBefore(fragment, reference)
              const lastInserted = reference ? reference.previousSibling : parent.lastChild
              let trailingParagraph: Element | null = null
              if (hasTrailing) {
                trailingParagraph = doc.createElement(paragraph.tagName.toLowerCase())
                trailingParagraph.appendChild(trailing)
                parent.insertBefore(trailingParagraph, reference)
              }
              const caret = doc.createRange()
              if (trailingParagraph) caret.setStart(trailingParagraph, 0)
              else if (lastInserted && lastInserted !== paragraph) caret.setStartAfter(lastInserted)
              else caret.setStart(paragraph, paragraph.childNodes.length)
              caret.collapse(true)
              if (sel) {
                sel.removeAllRanges()
                sel.addRange(caret)
              }
              savedRangeRef.current = caret.cloneRange()
              handled = true
            }
          } catch {
            handled = false
          }
        }

        if (!handled) {
          range.deleteContents()
          range.insertNode(fragment)
          const after = doc.createRange()
          if (lastNode && lastNode.parentNode) {
            after.setStartAfter(lastNode)
            after.collapse(true)
          } else {
            after.selectNodeContents(doc.body)
            after.collapse(false)
          }
          if (sel) {
            sel.removeAllRanges()
            sel.addRange(after)
          }
          savedRangeRef.current = after.cloneRange()
        }
      } catch (err) {
        console.warn('PageForge: falha ao inserir HTML no modo Design', err)
        return null
      }
      const value = serializeFrame()
      if (value == null) return null
      lastEmittedRef.current = value
      loadedHtmlRef.current = value
      try {
        win.focus()
      } catch {
        /* ignore */
      }
      scheduleOverlayUpdate()
      return value
    },
    [serializeFrame, scheduleOverlayUpdate]
  )

  const scrollToPath = useCallback(
    (path: number[] | null): void => {
      const doc = iframeRef.current?.contentDocument
      if (!doc || !path) return
      const el = getElementByPath(doc, path)
      if (el) {
        try {
          el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
        } catch {
          /* ignore */
        }
      }
      scheduleOverlayUpdate()
    },
    [scheduleOverlayUpdate]
  )

  const focus = useCallback((): void => {
    try {
      iframeRef.current?.contentWindow?.focus()
    } catch {
      /* ignore */
    }
  }, [])

  const getFrame = useCallback((): HTMLIFrameElement | null => iframeRef.current, [])

  const hasCaret = useCallback((): boolean => {
    const doc = iframeRef.current?.contentDocument
    return !!doc?.body && !doc.querySelector('frameset')
  }, [])

  useEffect(() => {
    const api: DesignApi = { insertHtml, focus, scrollToPath, getFrame, hasCaret }
    refs.design = api
    return () => {
      if (refs.design === api) refs.design = null
      if (emitTimerRef.current != null) window.clearTimeout(emitTimerRef.current)
      if (overlayRafRef.current != null) window.cancelAnimationFrame(overlayRafRef.current)
      if (selRafRef.current != null) window.cancelAnimationFrame(selRafRef.current)
      if (dragRef.current) {
        dragRef.current = null
      }
    }
  }, [insertHtml, focus, scrollToPath, getFrame, hasCaret])

  // Flush ao desmontar (troca de aba, fechamento de documento).
  useEffect(() => {
    return () => {
      emitNow()
    }
  }, [emitNow])

  // Atualiza overlay/rolagem quando a seleção muda por painéis, código ou pela barra de tags.
  useEffect(() => {
    const doc = iframeRef.current?.contentDocument
    if (!doc) return
    const tab = activeTabOf(useStore.getState())
    const sel = tab?.selection
    if (sel && sel.origin !== 'design' && sel.path && sel.path.length > 0) {
      const el = getElementByPath(doc, sel.path)
      if (el) {
        const r = el.getBoundingClientRect()
        const viewH = iframeRef.current?.clientHeight ?? 0
        if (r.top < 0 || r.bottom > viewH) {
          try {
            el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
          } catch {
            /* ignore */
          }
        }
      }
    }
    scheduleOverlayUpdate()
  }, [selectionKey, selectionPathJson, selectionOrigin, scheduleOverlayUpdate])

  // Redimensionamento direto (imagens e tabelas) via alça no overlay.
  const onHandlePointerDown = (e: React.PointerEvent<HTMLDivElement>): void => {
    if (!overlay) return
    e.preventDefault()
    e.stopPropagation()
    // Enquanto a alça é arrastada, mudanças de seleção no iframe (perda de foco, movimento
    // do mouse sobre o documento) não devem alterar o elemento selecionado.
    suppressSelectionUntilRef.current = Number.POSITIVE_INFINITY
    const doc = iframeRef.current?.contentDocument
    const el = doc ? getElementByPath(doc, overlay.path) : null
    if (!doc || !el) return
    const tag = el.tagName.toLowerCase()
    const kind: ResizeKind | null = tag === 'img' ? 'img' : tag === 'table' ? 'table' : null
    if (!kind) return
    const drag: DragState = {
      kind,
      path: overlay.path,
      startX: e.clientX,
      startY: e.clientY,
      startW: overlay.rect.width,
      startH: overlay.rect.height,
      startRect: { ...overlay.rect }
    }
    dragRef.current = drag
    // Captura o ponteiro para que os eventos continuem chegando à alça mesmo se o cursor
    // sair dela durante o redimensionamento.
    const handleEl = e.currentTarget as HTMLElement
    try {
      handleEl.setPointerCapture(e.pointerId)
    } catch {
      /* ignore */
    }

    const onMove = (ev: PointerEvent): void => {
      const d = dragRef.current
      if (!d) return
      const dx = ev.clientX - d.startX
      const dy = ev.clientY - d.startY
      const w = Math.max(8, Math.round(d.startW + dx))
      const h = Math.max(8, Math.round(d.startH + dy))
      const target = doc ? getElementByPath(doc, d.path) : null
      if (!target) return
      if (d.kind === 'img') {
        if (target instanceof HTMLElement && target.style.width) target.style.width = `${w}px`
        else target.setAttribute('width', String(w))
        if (target instanceof HTMLElement && target.style.height) target.style.height = `${h}px`
        else target.setAttribute('height', String(h))
        setOverlay((prev) => (prev ? { ...prev, rect: { ...prev.rect, width: w, height: h } } : prev))
      } else {
        if (target instanceof HTMLElement && target.style.width) target.style.width = `${w}px`
        else target.setAttribute('width', String(w))
        setOverlay((prev) => (prev ? { ...prev, rect: { ...prev.rect, width: w } } : prev))
      }
    }
    const onUp = (ev: PointerEvent): void => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      // Evita que o "mouseup"/clique de compatibilidade caia sobre o iframe e troque a seleção.
      ev.preventDefault()
      ev.stopPropagation()
      suppressSelectionUntilRef.current = performance.now() + 700
      try {
        if (handleEl.hasPointerCapture(ev.pointerId)) handleEl.releasePointerCapture(ev.pointerId)
      } catch {
        /* ignore */
      }
      dragRef.current = null
      emitNow()
      scheduleOverlayUpdate()
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
  }

  const runTableAction = (
    action: (table: Element, doc: Document) => void,
    label: string
  ): void => {
    useStore.getState().applyToSelected((el, doc) => {
      const table = el.tagName.toLowerCase() === 'table' ? el : el.closest('table')
      if (table) action(table, doc)
    }, label)
  }

  const overlayVisible = overlay && !isFrameset && !framesetDoc

  if (framesetDoc) {
    const st = useStore.getState()
    return (
      <div className="pane design-pane">
        <div className="design-placeholder">
          <div className="placeholder-icon">
            <Frame size={26} />
          </div>
          <h3>Este documento usa quadros (frameset)</h3>
          <p>
            Páginas com <code className="mono">&lt;frameset&gt;</code> dividem a janela em vários documentos e não podem
            ser editadas visualmente. Edite o código dos quadros ou selecione cada quadro no painel Frames.
          </p>
          <div className="placeholder-actions">
            <button type="button" className="btn primary" onClick={() => st.setViewMode('code')}>
              <Code2 size={14} /> Editar no modo Código
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                const s = useStore.getState()
                if (s.floatingPanels.frames) {
                  if (!s.openPanels.frames) s.togglePanel('frames')
                } else {
                  s.setDockOpen(true)
                  s.setPanelOpen('frames', true)
                }
              }}
            >
              <Frame size={14} /> Abrir painel Frames
            </button>
          </div>
          <p className="placeholder-hint">
            Dica: use a barra Inserir › HTML › Frames para substituir os quadros por outro layout, ou Ctrl+Z para
            desfazer.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="pane design-pane">
      <iframe
        ref={iframeRef}
        className="design-frame"
        title="Área de design"
        srcDoc={srcdoc}
        sandbox="allow-same-origin"
        onLoad={handleLoad}
      />
      {overlayVisible && overlay && (
        <div
          className="design-overlay"
          style={{
            left: overlay.rect.left,
            top: overlay.rect.top,
            width: overlay.rect.width,
            height: overlay.rect.height
          }}
        >
          {overlay.tableRelated && (
            <div
              className="design-quick"
              style={{ top: overlay.rect.top < 44 ? 'calc(100% + 6px)' : undefined }}
              onMouseDown={(e) => e.stopPropagation()}
            >
              <span className="quick-label">Tabela</span>
              <button
                title="Inserir linha abaixo"
                onClick={() => runTableAction((t, d) => addTableRow(t, d), 'Inserir linha na tabela')}
              >
                <Rows3 size={12} /> + Linha
              </button>
              <button
                title="Remover última linha"
                onClick={() => runTableAction((t) => removeTableRow(t), 'Remover linha da tabela')}
              >
                <Rows2 size={12} /> − Linha
              </button>
              <button
                title="Inserir coluna à direita"
                onClick={() => runTableAction((t, d) => addTableColumn(t, d), 'Inserir coluna na tabela')}
              >
                <Columns3 size={12} /> + Coluna
              </button>
              <button
                title="Remover última coluna"
                onClick={() => runTableAction((t) => removeTableColumn(t), 'Remover coluna da tabela')}
              >
                <Columns2 size={12} /> − Coluna
              </button>
            </div>
          )}
          {overlay.tag === 'img' && (
            <div
              className="design-quick"
              style={{ top: overlay.rect.top < 44 ? 'calc(100% + 6px)' : undefined }}
              onMouseDown={(e) => e.stopPropagation()}
            >
              <span className="quick-label">Imagem</span>
              <span className="quick-label">
                {Math.round(overlay.rect.width)} × {Math.round(overlay.rect.height)} px
              </span>
              <button
                title="Restaurar tamanho natural"
                onClick={() =>
                  useStore.getState().applyToSelected((el) => {
                    el.removeAttribute('width')
                    el.removeAttribute('height')
                    if (el instanceof HTMLElement) {
                      el.style.removeProperty('width')
                      el.style.removeProperty('height')
                    }
                  }, 'Restaurar tamanho da imagem')
                }
              >
                <Minus size={12} /> Tamanho natural
              </button>
            </div>
          )}
          {overlay.canResize && (
            <div
              className="design-handle"
              title="Arraste para redimensionar"
              onPointerDown={onHandlePointerDown}
            />
          )}
        </div>
      )}
      {isFrameset && (
        <div className="design-note">
          Este documento usa quadros (frameset). Selecione um quadro no painel Frames, edite no modo Código ou
          substitua os quadros usando a barra Inserir.
        </div>
      )}
    </div>
  )
}
