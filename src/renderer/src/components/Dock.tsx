import { ChevronRight, ExternalLink, PanelRightClose, PanelRightOpen } from 'lucide-react'
import { useStore } from '../store/editorStore'
import { PANEL_DEFS } from './panels/registry'

/** Dock lateral direito com os painéis encaixáveis (blocos que abrem e fecham). */
export function Dock(): React.JSX.Element {
  const dockOpen = useStore((s) => s.dockOpen)
  const setDockOpen = useStore((s) => s.setDockOpen)
  const openPanels = useStore((s) => s.openPanels)
  const floatingPanels = useStore((s) => s.floatingPanels)
  const togglePanel = useStore((s) => s.togglePanel)
  const floatPanel = useStore((s) => s.floatPanel)

  if (!dockOpen) {
    return (
      <aside className="dock-collapsed" aria-label="Painéis recolhidos">
        <button
          type="button"
          className="btn icon ghost"
          title="Mostrar painéis"
          aria-label="Mostrar painéis"
          onClick={() => setDockOpen(true)}
        >
          <PanelRightOpen size={16} />
        </button>
        <span
          className="faint"
          style={{ writingMode: 'vertical-rl', fontSize: 10.5, letterSpacing: 1, marginTop: 4, userSelect: 'none' }}
        >
          PAINÉIS
        </span>
      </aside>
    )
  }

  return (
    <aside className="dock" aria-label="Painéis">
      <div className="dock-head">
        <span className="dock-title">Painéis</span>
        <span className="spacer" />
        <button
          type="button"
          className="btn sm icon ghost"
          title="Recolher painéis"
          aria-label="Recolher painéis"
          onClick={() => setDockOpen(false)}
        >
          <PanelRightClose size={16} />
        </button>
      </div>
      <div className="dock-body">
        {PANEL_DEFS.map((def) => {
          // Painéis destacados como janelas flutuantes não aparecem duplicados no dock.
          if (floatingPanels[def.id]) return null
          const open = !!openPanels[def.id]
          const Icon = def.icon
          return (
            <section key={def.id} className={`panel${open ? ' open' : ''}`} aria-label={def.title}>
              <div
                className="panel-head"
                role="button"
                tabIndex={0}
                aria-expanded={open}
                title={open ? `Recolher ${def.title}` : `Expandir ${def.title}`}
                onClick={() => togglePanel(def.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    togglePanel(def.id)
                  }
                }}
              >
                <span className="panel-icon">
                  <Icon size={14} />
                </span>
                <span className="panel-title">{def.title}</span>
                <span className="panel-actions">
                  <button
                    type="button"
                    className="panel-action"
                    title="Abrir como painel flutuante"
                    aria-label={`Abrir ${def.title} como painel flutuante`}
                    onClick={(e) => {
                      e.stopPropagation()
                      floatPanel(def.id)
                    }}
                  >
                    <ExternalLink size={12} />
                  </button>
                </span>
                <span className="panel-chevron">
                  <ChevronRight size={13} />
                </span>
              </div>
              {open && (
                <div className={`panel-body${def.scroll ? ' scroll' : ''}`}>
                  <def.Body />
                </div>
              )}
            </section>
          )
        })}
        {Object.keys(floatingPanels).length > 0 && (
          <div className="panel-note" style={{ padding: '9px 10px 4px' }}>
            {Object.keys(floatingPanels).length === 1
              ? '1 painel está aberto como janela flutuante.'
              : `${Object.keys(floatingPanels).length} painéis estão abertos como janelas flutuantes.`}{' '}
            Use o botão de encaixar na janela flutuante para trazê-lo de volta ao dock.
          </div>
        )}
      </div>
    </aside>
  )
}
