import { create } from 'zustand'
import { EditorSelection } from '@codemirror/state'
import { refs } from '../lib/refs'
import { p5SelectionAtOffset, p5SelectionAtPath, type SourceRange } from '../lib/sourceMap'
import { applyToElement } from '../lib/htmlDom'
import { applySplices, diffSplice, type SpliceEdit } from '../lib/diff'
import { dirname, joinPath, uid } from '../lib/util'
import { newDocumentHtml } from '../lib/templates'
import {
  htmlToMarkdown,
  isMarkdownPath,
  markdownTitleFor,
  markdownToHtmlDocument,
  stripExtension
} from '../lib/markdown'
import { buildSingleFileHtml } from '../lib/exportHtml'

export type ViewMode = 'design' | 'code' | 'split'
export type FocusArea = 'design' | 'code'
export type SelectionOrigin = 'design' | 'code' | 'panel'

export type PanelId =
  | 'css'
  | 'layers'
  | 'behaviors'
  | 'history'
  | 'reference'
  | 'tagInspector'
  | 'frames'
  | 'results'

export type InsertTabId = 'common' | 'layout' | 'forms' | 'text' | 'html' | 'media'

export interface ElementSelection {
  /** Incrementado a cada nova seleção para forçar atualização de consumidores. */
  key: number
  path: number[] | null
  tag: string
  attrs: Record<string, string>
  inBody: boolean
  origin: SelectionOrigin
  source: SourceRange | null
}

export interface HistoryEntry {
  id: string
  label: string
  html: string
  at: number
  coalesceKey?: string
  icon?: string
}

export interface DocTab {
  id: string
  title: string
  filePath: string | null
  /** Formato do arquivo salvo em disco: HTML (página isolada) ou Markdown. */
  sourceFormat: 'html' | 'markdown'
  html: string
  savedHtml: string
  viewMode: ViewMode
  focusArea: FocusArea
  history: HistoryEntry[]
  historyIndex: number
  selection: ElementSelection | null
}

export interface ResultItem {
  id: string
  severity: 'error' | 'warning' | 'info' | 'ok'
  message: string
  detail?: string
  offset?: number
  length?: number
  path?: number[] | null
  line?: number
}

export interface ResultsState {
  kind: 'search' | 'validation' | 'links' | 'compat' | 'info'
  title: string
  summary: string
  items: ResultItem[]
  query?: string
}

export type DialogFieldType =
  | 'text'
  | 'number'
  | 'select'
  | 'textarea'
  | 'color'
  | 'checkbox'
  | 'date'
  | 'url'

export interface DialogField {
  name: string
  label: string
  type: DialogFieldType
  options?: Array<{ label: string; value: string }>
  value?: string | number | boolean
  placeholder?: string
  hint?: string
  min?: number
  max?: number
  step?: number
  required?: boolean
  rows?: number
  suffix?: string
  /** Ocupa a linha inteira do formulário. */
  full?: boolean
}

export interface DialogState {
  id: string
  title: string
  description?: string
  fields: DialogField[]
  submitLabel?: string
  wide?: boolean
  onSubmit: (values: Record<string, string | boolean>) => void
}

export interface FloatingRect {
  x: number
  y: number
  w: number
  h: number
}

export interface RecordingState {
  active: boolean
  edits: SpliceEdit[]
}

export interface SavedCommand {
  id: string
  name: string
  edits: SpliceEdit[]
  createdAt: number
}

export interface EditorState {
  tabs: DocTab[]
  activeTabId: string
  hydrated: boolean

  insertTab: InsertTabId
  dockOpen: boolean
  openPanels: Record<PanelId, boolean>
  floatingPanels: Partial<Record<PanelId, FloatingRect>>

  dialog: DialogState | null
  results: ResultsState | null
  recording: RecordingState | null
  commands: SavedCommand[]

  recentFiles: string[]

  status: string
  statusNonce: number
  inspectorOpen: boolean

  // ---- seleção / documento ----
  setViewMode(mode: ViewMode): void
  setFocusArea(area: FocusArea): void
  setHtml(html: string, label: string, opts?: { coalesceKey?: string; icon?: string }): void
  undo(): void
  redo(): void
  jumpHistory(index: number): void
  selectElementPath(path: number[], origin: SelectionOrigin, opts?: { syncCode?: boolean }): void
  selectBody(): void
  clearSelection(): void
  selectFromCode(offset: number): void
  /** Leva o cursor (e opcionalmente uma seleção) até um offset do código, abrindo o modo Dividido se necessário. */
  revealInCode(offset: number, length?: number): void
  applyToSelected(
    mutate: (el: Element, doc: Document) => void,
    label: string,
    opts?: { coalesceKey?: string }
  ): boolean
  insertHtml(html: string, label: string): void
  replaceDocument(html: string, label: string): void

  // ---- abas / arquivos ----
  newDocument(): void
  closeTab(id: string): void
  setActiveTab(id: string): void
  openFile(): Promise<void>
  openFileFromPath(filePath: string): Promise<void>
  /** Salva a aba ativa: grava HTML se o arquivo for .html/.htm, ou Markdown se for .md/.markdown. */
  saveActive(): Promise<boolean>
  saveActiveAs(): Promise<boolean>
  /** Exporta o documento ativo como um único arquivo HTML autocontido (imagens em data URI). */
  exportSingleFileHtml(): Promise<void>
  /** Exporta o documento ativo como Markdown (GFM). */
  exportMarkdown(): Promise<void>
  previewActive(): Promise<void>

  // ---- interface ----
  setInsertTab(tab: InsertTabId): void
  setDockOpen(open: boolean): void
  togglePanel(panel: PanelId): void
  setPanelOpen(panel: PanelId, open: boolean): void
  floatPanel(panel: PanelId): void
  dockPanel(panel: PanelId): void
  setFloatingRect(panel: PanelId, rect: FloatingRect): void
  setInspectorOpen(open: boolean): void
  openDialog(dialog: DialogState): void
  closeDialog(): void
  setResults(results: ResultsState | null): void
  statusMessage(text: string): void

  // ---- gravação de comandos ----
  startRecording(): void
  stopRecording(name: string): void
  cancelRecording(): void
  removeCommand(id: string): void
  replayCommand(id: string): void

  // ---- sessão ----
  restoreSession(): Promise<void>
}

let selectionKey = 0
let tabCounter = 0
let untitledCounter = 1
const HISTORY_LIMIT = 120

function nextSelectionKey(): number {
  selectionKey += 1
  return selectionKey
}

function refreshSnapshot(sel: ElementSelection, html: string): ElementSelection | null {
  if (sel.path === null) {
    // Seleção fora do body (ex.: <head>): tenta reencontrar pelo offset de origem.
    if (sel.source) {
      const at = p5SelectionAtOffset(html, sel.source.from)
      if (at && at.path === null && at.tag === sel.tag) {
        return { ...sel, key: nextSelectionKey(), attrs: at.attrs, source: at.source }
      }
    }
    return null
  }
  const fresh = p5SelectionAtPath(html, sel.path)
  if (!fresh) return null
  return {
    key: nextSelectionKey(),
    path: fresh.path,
    tag: fresh.tag,
    attrs: fresh.attrs,
    inBody: fresh.inBody,
    origin: sel.origin,
    source: fresh.source
  }
}

function createTabRecord(init: {
  title: string
  html: string
  filePath?: string | null
  viewMode?: ViewMode
  sourceFormat?: 'html' | 'markdown'
}): DocTab {
  const id = uid('tab')
  const filePath = init.filePath ?? null
  const entry: HistoryEntry = {
    id: uid('h'),
    label: filePath ? (isMarkdownPath(filePath) ? 'Abrir Markdown' : 'Abrir documento') : 'Nova página',
    html: init.html,
    at: Date.now(),
    icon: filePath ? 'open' : 'new'
  }
  return {
    id,
    title: init.title,
    filePath,
    sourceFormat: init.sourceFormat ?? (filePath && isMarkdownPath(filePath) ? 'markdown' : 'html'),
    html: init.html,
    savedHtml: init.html,
    viewMode: init.viewMode ?? 'design',
    focusArea: (init.viewMode ?? 'design') === 'code' ? 'code' : 'design',
    history: [entry],
    historyIndex: 0,
    selection: null
  }
}

function createBlankTab(): DocTab {
  const n = untitledCounter++
  return createTabRecord({ title: `Sem título ${n}.html`, html: newDocumentHtml(`Documento sem título ${n}`) })
}

const DEFAULT_OPEN_PANELS: Record<PanelId, boolean> = {
  css: true,
  layers: false,
  behaviors: false,
  history: false,
  reference: false,
  tagInspector: false,
  frames: false,
  results: false
}

export function activeTabOf(state: { tabs: DocTab[]; activeTabId: string }): DocTab {
  return state.tabs.find((t) => t.id === state.activeTabId) ?? state.tabs[0]
}

export const selectActiveTab = (s: EditorState): DocTab => activeTabOf(s)

function api(): Window['pageforge'] | null {
  return typeof window !== 'undefined' && window.pageforge ? window.pageforge : null
}

const firstTab = createTabRecord({ title: 'Sem título 1.html', html: newDocumentHtml('Documento sem título 1') })
untitledCounter = 2

export const useStore = create<EditorState>((set, get) => {
  /** Dispara a seleção do elemento no editor de código (se visível). */
  const syncCodeToSource = (sel: ElementSelection): void => {
    const view = refs.codeView
    if (!view || !sel.source) return
    const len = view.state.doc.length
    const from = Math.max(0, Math.min(sel.source.from, len))
    const to = Math.max(from, Math.min(sel.source.to, len))
    refs.suppressCodeSelection = true
    refs.ignoreCodeSelectionEvents = true
    try {
      view.dispatch({
        selection: EditorSelection.range(from, to),
        scrollIntoView: true
      })
    } finally {
      refs.suppressCodeSelection = false
    }
  }

  const pushSelection = (sel: ElementSelection | null): void => {
    const state = get()
    set({
      tabs: state.tabs.map((t) => (t.id === state.activeTabId ? { ...t, selection: sel } : t))
    })
  }

  return {
    tabs: [firstTab],
    activeTabId: firstTab.id,
    hydrated: false,
    insertTab: 'common',
    dockOpen: true,
    openPanels: { ...DEFAULT_OPEN_PANELS },
    floatingPanels: {},
    dialog: null,
    results: null,
    recording: null,
    commands: [],
    recentFiles: [],
    status: 'Pronto',
    statusNonce: 0,
    inspectorOpen: true,

    statusMessage: (text) => set((s) => ({ status: text, statusNonce: s.statusNonce + 1 })),

    setViewMode: (mode) => {
      const state = get()
      const tab = activeTabOf(state)
      const focusArea: FocusArea = mode === 'code' ? 'code' : mode === 'design' ? 'design' : tab.focusArea
      set({
        tabs: state.tabs.map((t) => (t.id === tab.id ? { ...t, viewMode: mode, focusArea } : t))
      })
    },

    setFocusArea: (area) => {
      const state = get()
      const tab = activeTabOf(state)
      if (tab.focusArea === area) return
      set({ tabs: state.tabs.map((t) => (t.id === tab.id ? { ...t, focusArea: area } : t)) })
    },

    setHtml: (html, label, opts = {}) => {
      const state = get()
      const tab = activeTabOf(state)
      if (!tab || html === tab.html) return
      const now = Date.now()
      const prevHtml = tab.html
      const history = tab.history.slice(0, tab.historyIndex + 1)
      let historyIndex = history.length - 1
      const last = history[historyIndex]

      if (last && last.html === html) {
        history[historyIndex] = { ...last, label, at: now, icon: opts.icon ?? last.icon }
      } else if (
        opts.coalesceKey &&
        last &&
        last.coalesceKey === opts.coalesceKey &&
        now - last.at < 1500
      ) {
        history[historyIndex] = { ...last, html, at: now, label, icon: opts.icon ?? last.icon }
      } else {
        history.push({ id: uid('h'), label, html, at: now, coalesceKey: opts.coalesceKey, icon: opts.icon })
        historyIndex = history.length - 1
        if (history.length > HISTORY_LIMIT) {
          const drop = history.length - HISTORY_LIMIT
          history.splice(0, drop)
          historyIndex -= drop
        }
      }

      let recording = state.recording
      if (recording?.active) {
        recording = { active: true, edits: [...recording.edits, diffSplice(prevHtml, html)] }
      }

      const selection = tab.selection ? refreshSnapshot(tab.selection, html) : null
      set({
        tabs: state.tabs.map((t) => (t.id === tab.id ? { ...t, html, history, historyIndex, selection } : t)),
        recording
      })
    },

    undo: () => {
      const tab = activeTabOf(get())
      if (!tab || tab.historyIndex <= 0) return
      get().jumpHistory(tab.historyIndex - 1)
    },

    redo: () => {
      const tab = activeTabOf(get())
      if (!tab || tab.historyIndex >= tab.history.length - 1) return
      get().jumpHistory(tab.historyIndex + 1)
    },

    jumpHistory: (index) => {
      const state = get()
      const tab = activeTabOf(state)
      if (!tab || index < 0 || index >= tab.history.length || index === tab.historyIndex) return
      const entry = tab.history[index]
      let selection = tab.selection ? refreshSnapshot(tab.selection, entry.html) : null
      if (tab.selection && !selection && tab.selection.path !== null) {
        selection = refreshSnapshot({ ...tab.selection, path: tab.selection.path }, entry.html)
      }
      const cancelling = !!state.recording?.active
      set({
        tabs: state.tabs.map((t) =>
          t.id === tab.id ? { ...t, html: entry.html, historyIndex: index, selection } : t
        ),
        recording: cancelling ? null : state.recording,
        status: cancelling
          ? 'Gravação de comando cancelada (desfazer/refazer durante a gravação).'
          : `Histórico: ${entry.label}`,
        statusNonce: state.statusNonce + 1
      })
    },

    selectElementPath: (path, origin, opts = {}) => {
      const state = get()
      const tab = activeTabOf(state)
      if (!tab) return
      const fresh = p5SelectionAtPath(tab.html, path)
      if (!fresh) return
      const current = tab.selection
      if (
        current &&
        current.origin !== 'code' &&
        current.path !== null &&
        JSON.stringify(current.path) === JSON.stringify(fresh.path) &&
        current.tag === fresh.tag &&
        JSON.stringify(current.attrs) === JSON.stringify(fresh.attrs) &&
        origin === 'design'
      ) {
        // Nada mudou visualmente; evita re-disparos de seleção no editor de código.
        return
      }
      const sel: ElementSelection = {
        key: nextSelectionKey(),
        path: fresh.path,
        tag: fresh.tag,
        attrs: fresh.attrs,
        inBody: fresh.inBody,
        origin,
        source: fresh.source
      }
      pushSelection(sel)
      if (opts.syncCode !== false) syncCodeToSource(sel)
    },

    selectBody: () => {
      get().selectElementPath([], 'panel')
    },

    clearSelection: () => pushSelection(null),

    selectFromCode: (offset) => {
      const state = get()
      const tab = activeTabOf(state)
      if (!tab) return
      const fresh = p5SelectionAtOffset(tab.html, offset)
      if (!fresh) return
      const current = tab.selection
      if (
        current &&
        current.tag === fresh.tag &&
        JSON.stringify(current.path) === JSON.stringify(fresh.path) &&
        JSON.stringify(current.attrs) === JSON.stringify(fresh.attrs)
      ) {
        return
      }
      pushSelection({
        key: nextSelectionKey(),
        path: fresh.path,
        tag: fresh.tag,
        attrs: fresh.attrs,
        inBody: fresh.inBody,
        origin: 'code',
        source: fresh.source
      })
    },

    revealInCode: (offset, length = 0) => {
      const state = get()
      const tab = activeTabOf(state)
      if (!tab) return
      const len = tab.html.length
      const from = Math.max(0, Math.min(offset, len))
      const to = Math.max(from, Math.min(from + Math.max(0, length), len))
      const view = refs.codeView
      if (view) {
        refs.suppressCodeSelection = true
        refs.ignoreCodeSelectionEvents = true
        try {
          view.dispatch({ selection: EditorSelection.range(from, to), scrollIntoView: true })
        } finally {
          refs.suppressCodeSelection = false
        }
        view.focus()
        get().selectFromCode(from)
        return
      }
      refs.pendingReveal = { from, to }
      if (tab.viewMode === 'design') {
        set({
          tabs: state.tabs.map((t) => (t.id === tab.id ? { ...t, viewMode: 'split' } : t))
        })
      }
    },

    applyToSelected: (mutate, label, opts = {}) => {
      const state = get()
      const tab = activeTabOf(state)
      const sel = tab?.selection
      if (!tab || !sel || sel.path === null) {
        state.statusMessage('Selecione um elemento dentro do documento para alterar propriedades.')
        return false
      }
      const newHtml = applyToElement(tab.html, sel.path, mutate)
      if (newHtml === tab.html) return false
      get().setHtml(newHtml, label, {
        coalesceKey: opts.coalesceKey ? `${opts.coalesceKey}:${sel.path.join('.')}` : undefined,
        icon: 'edit'
      })
      return true
    },

    insertHtml: (html, label) => {
      const state = get()
      const tab = activeTabOf(state)
      if (!tab) return
      const designFocused = tab.viewMode !== 'code' && tab.focusArea === 'design' && refs.design
      if (designFocused) {
        const newHtml = refs.design!.insertHtml(html)
        if (newHtml != null) {
          get().setHtml(newHtml, label, { icon: 'insert' })
          state.statusMessage(`${label}: inserido no modo Design.`)
          return
        }
      }
      // Insere no código, na posição do cursor (ou após o elemento selecionado).
      const view = refs.codeView
      let from: number
      let to: number
      if (view) {
        const main = view.state.selection.main
        from = main.from
        to = main.to
      } else if (tab.selection?.source && tab.selection.path !== null) {
        from = tab.selection.source.to
        to = from
      } else {
        const idx = tab.html.toLowerCase().lastIndexOf('</body>')
        from = to = idx >= 0 ? idx : tab.html.length
      }
      const newHtml = tab.html.slice(0, from) + html + tab.html.slice(to)
      const caret = from + html.length
      refs.pendingCaret = caret
      get().setHtml(newHtml, label, { icon: 'insert' })
      get().selectFromCode(caret)
      state.statusMessage(`${label}: inserido no modo Código.`)
    },

    replaceDocument: (html, label) => {
      const state = get()
      const tab = activeTabOf(state)
      if (!tab) return
      // Substitui o documento inteiro como uma nova entrada de histórico.
      get().setHtml(html, label, { icon: 'insert' })
      pushSelection(null)
      state.statusMessage(`${label}: documento atualizado.`)
    },

    // ---------- abas / arquivos ----------
    newDocument: () => {
      const tab = createBlankTab()
      set((s) => ({ tabs: [...s.tabs, tab], activeTabId: tab.id, status: `Novo documento: ${tab.title}`, statusNonce: s.statusNonce + 1 }))
    },

    closeTab: (id) => {
      const state = get()
      const idx = state.tabs.findIndex((t) => t.id === id)
      const tab = state.tabs[idx]
      if (!tab) return
      if (tab.html !== tab.savedHtml) {
        const ok = window.confirm(`Fechar "${tab.title}"? As alterações não salvas serão perdidas.`)
        if (!ok) return
      }
      let tabs = state.tabs.filter((t) => t.id !== id)
      if (tabs.length === 0) tabs = [createBlankTab()]
      let activeTabId = state.activeTabId
      if (state.activeTabId === id) {
        activeTabId = tabs[Math.max(0, Math.min(idx, tabs.length - 1))].id
      }
      set({ tabs, activeTabId })
    },

    setActiveTab: (id) => {
      if (get().tabs.some((t) => t.id === id)) set({ activeTabId: id })
    },

    openFile: async () => {
      const bridge = api()
      if (!bridge) return
      const res = await bridge.openFile()
      if (res.canceled) return
      if (res.error || res.filePath === undefined || res.content === undefined) {
        get().statusMessage(`Falha ao abrir arquivo: ${res.error ?? 'erro desconhecido'}`)
        return
      }
      openPath(res.filePath, res.content)
    },

    openFileFromPath: async (filePath) => {
      const state = get()
      const existing = state.tabs.find((t) => t.filePath === filePath)
      if (existing) {
        set({ activeTabId: existing.id })
        return
      }
      const bridge = api()
      if (!bridge) return
      const res = await bridge.readFile(filePath)
      if (!res.ok || res.content === undefined) {
        get().statusMessage(`Não foi possível abrir "${filePath}".`)
        return
      }
      openPath(filePath, res.content)
    },

    saveActive: async () => {
      const state = get()
      const tab = activeTabOf(state)
      if (!tab) return false
      if (!tab.filePath) return get().saveActiveAs()
      const bridge = api()
      if (!bridge) return false
      const htmlToSave = tab.html
      const asMarkdown = isMarkdownPath(tab.filePath)
      // Arquivos .md/.markdown são gravados de volta em Markdown; os demais, em HTML.
      const contentToSave = asMarkdown ? htmlToMarkdown(htmlToSave) : htmlToSave
      const res = await bridge.saveFile(tab.filePath, contentToSave)
      if (!res.ok) {
        get().statusMessage(`Falha ao salvar: ${res.error ?? 'erro desconhecido'}`)
        return false
      }
      const after = get()
      set({
        tabs: after.tabs.map((t) =>
          t.id === tab.id
            ? {
                ...t,
                savedHtml: htmlToSave,
                title: baseName(tab.filePath as string),
                sourceFormat: asMarkdown ? 'markdown' : 'html'
              }
            : t
        ),
        recentFiles: addRecent(after.recentFiles, tab.filePath),
        status: `Salvo${asMarkdown ? ' (Markdown)' : ''}: ${tab.filePath}`,
        statusNonce: after.statusNonce + 1
      })
      return true
    },

    saveActiveAs: async () => {
      const state = get()
      const tab = activeTabOf(state)
      if (!tab) return false
      const bridge = api()
      if (!bridge) return false
      const preferMarkdown =
        tab.sourceFormat === 'markdown' || isMarkdownPath(tab.filePath ?? '') || isMarkdownPath(tab.title)
      const defaultPath =
        tab.filePath ??
        (preferMarkdown ? `${stripExtension(baseName(tab.title)) || 'documento'}.md` : tab.title)
      const chosen = await bridge.chooseSavePath(defaultPath, preferMarkdown ? 'markdown' : 'html', tab.title)
      if (chosen.canceled) return false
      if (chosen.error || !chosen.filePath) {
        get().statusMessage(`Falha ao salvar: ${chosen.error ?? 'erro desconhecido'}`)
        return false
      }
      const savedPath = chosen.filePath
      const asMarkdown = isMarkdownPath(savedPath)
      const htmlToSave = tab.html
      const contentToSave = asMarkdown ? htmlToMarkdown(htmlToSave) : htmlToSave
      const res = await bridge.saveFile(savedPath, contentToSave)
      if (!res.ok) {
        get().statusMessage(`Falha ao salvar: ${res.error ?? 'erro desconhecido'}`)
        return false
      }
      const after = get()
      set({
        tabs: after.tabs.map((t) =>
          t.id === tab.id
            ? {
                ...t,
                filePath: savedPath,
                savedHtml: htmlToSave,
                title: baseName(savedPath),
                sourceFormat: asMarkdown ? 'markdown' : 'html'
              }
            : t
        ),
        recentFiles: addRecent(after.recentFiles, savedPath),
        status: `Salvo${asMarkdown ? ' (Markdown)' : ''}: ${savedPath}`,
        statusNonce: after.statusNonce + 1
      })
      return true
    },

    previewActive: async () => {
      const state = get()
      const tab = activeTabOf(state)
      const bridge = api()
      if (!tab || !bridge) return
      const baseDir = tab.filePath ? dirname(tab.filePath) : null
      const res = await bridge.previewHtml(tab.html, baseDir)
      if (!res.ok) state.statusMessage(`Não foi possível abrir a visualização: ${res.error ?? 'erro'}`)
      else state.statusMessage('Documento aberto no navegador padrão para visualização.')
    },

    exportSingleFileHtml: async () => {
      const state = get()
      const tab = activeTabOf(state)
      const bridge = api()
      if (!tab || !bridge) return
      state.statusMessage('Preparando HTML único (embutindo imagens)…')
      const baseDir = tab.filePath ? dirname(tab.filePath) : null
      const result = await buildSingleFileHtml(tab.html, async (src) => {
        try {
          const resolved = await bridge.resolveImage(src, baseDir)
          return resolved.ok && resolved.dataUri ? resolved.dataUri : null
        } catch {
          return null
        }
      })
      const baseNoExt = stripExtension(baseName(tab.filePath ?? tab.title)) || 'documento'
      const suggested = `${baseNoExt}.single.html`
      const defaultPath = tab.filePath ? joinPath(dirname(tab.filePath), suggested) : suggested
      const chosen = await bridge.chooseSavePath(defaultPath, 'html', suggested)
      if (chosen.canceled || !chosen.filePath) {
        get().statusMessage('Exportação em HTML único cancelada.')
        return
      }
      const saved = await bridge.saveFile(chosen.filePath, result.html)
      if (!saved.ok) {
        get().statusMessage(`Falha ao exportar HTML único: ${saved.error ?? 'erro desconhecido'}`)
        return
      }
      const after = get()
      const embeddedText = `${result.embeddedCount} imagem(ns) embutida(s)`
      const failedText = result.failed.length > 0 ? `, ${result.failed.length} não embutida(s)` : ''
      const summary = `HTML único exportado (${embeddedText}${failedText}): ${chosen.filePath}`
      if (result.failed.length > 0) {
        const items: ResultItem[] = result.failed.map((f) => ({
          id: uid('r'),
          severity: 'warning',
          message: `Imagem não embutida: ${f.src}`,
          detail: f.error
        }))
        set({
          status: summary,
          statusNonce: after.statusNonce + 1,
          results: {
            kind: 'info',
            title: 'Exportação em HTML único',
            summary: `${embeddedText}; ${result.failed.length} imagem(ns) não puderam ser embutidas e mantiveram o caminho original.`,
            items
          },
          dockOpen: after.floatingPanels.results ? after.dockOpen : true,
          openPanels: { ...after.openPanels, results: true }
        })
      } else {
        set({ status: summary, statusNonce: after.statusNonce + 1 })
      }
    },

    exportMarkdown: async () => {
      const state = get()
      const tab = activeTabOf(state)
      const bridge = api()
      if (!tab || !bridge) return
      const markdown = htmlToMarkdown(tab.html)
      const baseNoExt = stripExtension(baseName(tab.filePath ?? tab.title)) || 'documento'
      const suggested = `${baseNoExt}.md`
      const defaultPath = tab.filePath ? joinPath(dirname(tab.filePath), suggested) : suggested
      const chosen = await bridge.chooseSavePath(defaultPath, 'markdown', suggested)
      if (chosen.canceled || !chosen.filePath) {
        get().statusMessage('Exportação em Markdown cancelada.')
        return
      }
      const saved = await bridge.saveFile(chosen.filePath, markdown)
      if (!saved.ok) {
        get().statusMessage(`Falha ao exportar Markdown: ${saved.error ?? 'erro desconhecido'}`)
        return
      }
      const after = get()
      set({ status: `Markdown exportado: ${chosen.filePath}`, statusNonce: after.statusNonce + 1 })
    },

    // ---------- interface ----------
    setInsertTab: (tab) => set({ insertTab: tab }),
    setDockOpen: (open) => set({ dockOpen: open }),
    togglePanel: (panel) => set((s) => ({ openPanels: { ...s.openPanels, [panel]: !s.openPanels[panel] } })),
    setPanelOpen: (panel, open) => set((s) => ({ openPanels: { ...s.openPanels, [panel]: open } })),

    floatPanel: (panel) =>
      set((s) => {
        if (s.floatingPanels[panel]) return s
        return {
          floatingPanels: { ...s.floatingPanels, [panel]: { x: 220, y: 140, w: 340, h: 440 } },
          openPanels: { ...s.openPanels, [panel]: true }
        }
      }),

    dockPanel: (panel) =>
      set((s) => {
        const next = { ...s.floatingPanels }
        delete next[panel]
        return { floatingPanels: next, openPanels: { ...s.openPanels, [panel]: true } }
      }),

    setFloatingRect: (panel, rect) =>
      set((s) => ({ floatingPanels: { ...s.floatingPanels, [panel]: rect } })),

    setInspectorOpen: (open) => set({ inspectorOpen: open }),
    openDialog: (dialog) => set({ dialog }),
    closeDialog: () => set({ dialog: null }),
    setResults: (results) => set({ results }),

    // ---------- gravação de comandos ----------
    startRecording: () => {
      set({ recording: { active: true, edits: [] } })
      get().statusMessage('Gravação iniciada: as próximas alterações serão gravadas como comando.')
    },

    stopRecording: (name) => {
      const state = get()
      const rec = state.recording
      if (!rec?.active) return
      if (rec.edits.length === 0) {
        set({ recording: null })
        state.statusMessage('Gravação encerrada sem alterações; nenhum comando foi criado.')
        return
      }
      const clean = name.trim() || 'Comando sem título'
      const command: SavedCommand = { id: uid('cmd'), name: clean, edits: rec.edits, createdAt: Date.now() }
      set({ recording: null, commands: [...state.commands, command] })
      state.statusMessage(`Comando gravado: "${clean}" (${rec.edits.length} alterações).`)
    },

    cancelRecording: () => {
      set({ recording: null })
      get().statusMessage('Gravação cancelada.')
    },

    removeCommand: (id) => set((s) => ({ commands: s.commands.filter((c) => c.id !== id) })),

    replayCommand: (id) => {
      const state = get()
      const cmd = state.commands.find((c) => c.id === id)
      const tab = activeTabOf(state)
      if (!cmd || !tab) return
      const nextHtml = applySplices(tab.html, cmd.edits)
      if (nextHtml === tab.html) {
        state.statusMessage(`O comando "${cmd.name}" não produziu alterações neste documento.`)
        return
      }
      get().setHtml(nextHtml, `Comando: ${cmd.name}`, { icon: 'command' })
      state.statusMessage(`Comando executado: "${cmd.name}".`)
    },

    // ---------- sessão ----------
    restoreSession: async () => {
      const bridge = api()
      if (!bridge) {
        set({ hydrated: true })
        return
      }
      try {
        const raw = (await bridge.loadState()) as PersistedState | null
        if (!raw || typeof raw !== 'object' || !Array.isArray(raw.tabs) || raw.tabs.length === 0) {
          set({ hydrated: true })
          return
        }
        const tabs: DocTab[] = []
        for (const t of raw.tabs) {
          if (!t || typeof t.html !== 'string') continue
          const history = Array.isArray(t.history) && t.history.length
            ? t.history
                .filter((h) => h && typeof h.html === 'string')
                .slice(-40)
                .map((h) => ({ ...h, id: uid('h'), coalesceKey: undefined }))
            : [{ id: uid('h'), label: 'Sessão restaurada', html: t.html, at: Date.now() }]
          const idx = Math.max(0, Math.min(t.historyIndex ?? history.length - 1, history.length - 1))
          const restoredPath = typeof t.filePath === 'string' ? t.filePath : null
          tabs.push({
            id: uid('tab'),
            title: typeof t.title === 'string' ? t.title : 'Sem título',
            filePath: restoredPath,
            sourceFormat:
              t.sourceFormat === 'markdown' || (restoredPath !== null && isMarkdownPath(restoredPath))
                ? 'markdown'
                : 'html',
            html: t.html,
            savedHtml: typeof t.savedHtml === 'string' ? t.savedHtml : t.html,
            viewMode: t.viewMode === 'code' || t.viewMode === 'split' ? t.viewMode : 'design',
            focusArea: t.focusArea === 'code' ? 'code' : 'design',
            history,
            historyIndex: idx,
            selection: null
          })
        }
        const restoredTabs = tabs.length ? tabs : [createBlankTab()]
        const activeIdx = Math.max(0, raw.tabs.findIndex((t) => t && t.wasActive))
        set({
          tabs: restoredTabs,
          activeTabId: restoredTabs[activeIdx]?.id ?? restoredTabs[0].id,
          recentFiles: Array.isArray(raw.recentFiles) ? raw.recentFiles.filter((x) => typeof x === 'string') : [],
          openPanels: { ...DEFAULT_OPEN_PANELS, ...(raw.openPanels ?? {}) },
          dockOpen: raw.dockOpen !== false,
          commands: Array.isArray(raw.commands)
            ? raw.commands.filter((c) => c && typeof c.name === 'string' && Array.isArray(c.edits))
            : [],
          hydrated: true
        })
      } catch {
        set({ hydrated: true })
      }
    }
  }
})

function baseName(filePath: string): string {
  const parts = filePath.split(/[\\/]/)
  return parts[parts.length - 1] || filePath
}

function addRecent(list: string[], filePath: string): string[] {
  return [filePath, ...list.filter((p) => p !== filePath)].slice(0, 10)
}

function openPath(filePath: string, content: string): void {
  const state = useStore.getState()
  const existing = state.tabs.find((t) => t.filePath === filePath)
  if (existing) {
    useStore.setState({ activeTabId: existing.id, recentFiles: addRecent(state.recentFiles, filePath) })
    return
  }
  const markdown = isMarkdownPath(filePath)
  // Arquivos Markdown são convertidos em HTML limpo para edição visual; ao salvar, voltam a ser Markdown.
  const html = markdown ? markdownToHtmlDocument(content, markdownTitleFor(filePath)) : content
  const tab = createTabRecord({
    title: baseName(filePath),
    html,
    filePath,
    viewMode: 'design',
    sourceFormat: markdown ? 'markdown' : 'html'
  })
  useStore.setState({
    tabs: [...state.tabs, tab],
    activeTabId: tab.id,
    recentFiles: addRecent(state.recentFiles, filePath),
    status: markdown ? `Aberto (Markdown convertido para edição): ${filePath}` : `Aberto: ${filePath}`,
    statusNonce: state.statusNonce + 1
  })
}

// ---------------------------------------------------------------------------
// Persistência de sessão
// ---------------------------------------------------------------------------

interface PersistedTab {
  title: string
  filePath: string | null
  sourceFormat: 'html' | 'markdown'
  html: string
  savedHtml: string
  viewMode: ViewMode
  focusArea: FocusArea
  history: Array<Pick<HistoryEntry, 'label' | 'html' | 'at' | 'icon'>>
  historyIndex: number
  wasActive?: boolean
}

export interface PersistedState {
  tabs: PersistedTab[]
  recentFiles: string[]
  openPanels: Record<PanelId, boolean>
  dockOpen: boolean
  commands: SavedCommand[]
}

export function getPersistedState(): PersistedState {
  const s = useStore.getState()
  return {
    tabs: s.tabs.map((t) => {
      const trimmed = t.history.slice(-40)
      const offset = t.history.length - trimmed.length
      return {
        title: t.title,
        filePath: t.filePath,
        sourceFormat: t.sourceFormat,
        html: t.html,
        savedHtml: t.savedHtml,
        viewMode: t.viewMode,
        focusArea: t.focusArea,
        history: trimmed.map((h) => ({ label: h.label, html: h.html, at: h.at, icon: h.icon })),
        historyIndex: Math.max(0, t.historyIndex - offset),
        wasActive: t.id === s.activeTabId
      }
    }),
    recentFiles: s.recentFiles,
    openPanels: s.openPanels,
    dockOpen: s.dockOpen,
    commands: s.commands.map((c) => ({ ...c, edits: c.edits.slice(0, 4000) }))
  }
}
