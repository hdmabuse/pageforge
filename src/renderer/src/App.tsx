import { useEffect } from 'react'
import { MenuBar } from './components/MenuBar'
import { InsertBar } from './components/InsertBar'
import { DocumentTabs } from './components/DocumentTabs'
import { DocumentWindow } from './components/DocumentWindow'
import { Dock } from './components/Dock'
import { StatusBar } from './components/StatusBar'
import { GenericDialog } from './components/GenericDialog'
import { FloatingPanels } from './components/FloatingPanels'
import { activeTabOf, getPersistedState, useStore } from './store/editorStore'

let restoreStarted = false

export default function App(): React.JSX.Element {
  const hydrated = useStore((s) => s.hydrated)

  // Restaura a sessão anterior e persiste alterações com debounce.
  useEffect(() => {
    if (!restoreStarted) {
      restoreStarted = true
      void useStore.getState().restoreSession()
    }
    let timer: number | null = null
    const schedule = (): void => {
      if (timer != null) window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        timer = null
        if (useStore.getState().hydrated) void window.pageforge?.saveState(getPersistedState())
      }, 800)
    }
    const unsub = useStore.subscribe(schedule)
    const flush = (): void => {
      if (useStore.getState().hydrated) void window.pageforge?.saveState(getPersistedState())
    }
    window.addEventListener('beforeunload', flush)
    const onVisibility = (): void => {
      if (document.visibilityState === 'hidden') flush()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      unsub()
      window.removeEventListener('beforeunload', flush)
      document.removeEventListener('visibilitychange', onVisibility)
      if (timer != null) window.clearTimeout(timer)
      flush()
    }
  }, [])

  // Atalhos globais (os atalhos de edição dentro do Design e do CodeMirror têm tratamento próprio).
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const mod = e.ctrlKey || e.metaKey
      const key = e.key.toLowerCase()
      const st = useStore.getState()
      const target = e.target as HTMLElement | null
      const inCode = !!target?.closest?.('.cm-editor')
      const tag = target?.tagName?.toLowerCase() ?? ''
      const inField = tag === 'input' || tag === 'textarea' || tag === 'select' || !!target?.isContentEditable

      if (e.key === 'F5') {
        e.preventDefault()
        void st.previewActive()
        return
      }
      if (!mod) return
      if (key === 's') {
        e.preventDefault()
        if (e.shiftKey) void st.saveActiveAs()
        else void st.saveActive()
        return
      }
      if (key === 'n') {
        e.preventDefault()
        st.newDocument()
        return
      }
      if (key === 'o') {
        e.preventDefault()
        void st.openFile()
        return
      }
      if (key === 'w') {
        e.preventDefault()
        st.closeTab(activeTabOf(st).id)
        return
      }
      if (key === '1') {
        e.preventDefault()
        st.setViewMode('design')
        return
      }
      if (key === '2') {
        e.preventDefault()
        st.setViewMode('code')
        return
      }
      if (key === '3') {
        e.preventDefault()
        st.setViewMode('split')
        return
      }
      if ((key === 'z' || key === 'y') && !inCode && !inField) {
        e.preventDefault()
        if (key === 'y' || e.shiftKey) st.redo()
        else st.undo()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (!hydrated) {
    return (
      <div className="loading-screen">
        <span className="brand-mark">PF</span>
        <div style={{ fontWeight: 650, fontSize: 15, color: 'var(--text)' }}>PageForge</div>
        <div style={{ fontSize: 12 }}>Preparando o editor…</div>
      </div>
    )
  }

  return (
    <div className="app">
      <MenuBar />
      <InsertBar />
      <DocumentTabs />
      <div className="workspace">
        <div className="center-col">
          <DocumentWindow />
        </div>
        <Dock />
      </div>
      <StatusBar />
      <GenericDialog />
      <FloatingPanels />
    </div>
  )
}
