import { Plus, X } from 'lucide-react'
import { useStore } from '../store/editorStore'

export function DocumentTabs(): React.JSX.Element {
  const tabs = useStore((s) => s.tabs)
  const activeTabId = useStore((s) => s.activeTabId)
  const setActiveTab = useStore((s) => s.setActiveTab)
  const closeTab = useStore((s) => s.closeTab)
  const newDocument = useStore((s) => s.newDocument)

  return (
    <div className="doctabs" role="tablist" aria-label="Documentos abertos">
      {tabs.map((tab) => {
        const dirty = tab.html !== tab.savedHtml
        const active = tab.id === activeTabId
        return (
          <div
            key={tab.id}
            role="tab"
            aria-selected={active}
            className={`doc-tab${active ? ' active' : ''}`}
            title={tab.filePath ?? tab.title}
            onClick={() => setActiveTab(tab.id)}
            onMouseDown={(e) => {
              if (e.button === 1) {
                e.preventDefault()
                closeTab(tab.id)
              }
            }}
          >
            {dirty && <span className="tab-dot" title="Alterações não salvas" />}
            <span className="tab-title">{tab.title}</span>
            <button
              type="button"
              className="tab-close"
              title="Fechar documento"
              aria-label={`Fechar ${tab.title}`}
              onClick={(e) => {
                e.stopPropagation()
                closeTab(tab.id)
              }}
            >
              <X size={12} />
            </button>
          </div>
        )
      })}
      <button type="button" className="doctabs-add" title="Novo documento (Ctrl+N)" onClick={() => newDocument()}>
        <Plus size={15} />
      </button>
    </div>
  )
}
