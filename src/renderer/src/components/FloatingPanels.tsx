import { useRef } from 'react'
import { PanelRight, X } from 'lucide-react'
import { useStore, type FloatingRect, type PanelId } from '../store/editorStore'
import { clamp } from '../lib/util'
import { getPanelDef } from './panels/registry'

interface FloatingPanelProps {
  panelId: PanelId
  rect: FloatingRect
}

/** Janela flutuante arrastável e redimensionável para um painel destacado do dock. */
function FloatingPanel({ panelId, rect }: FloatingPanelProps): React.JSX.Element {
  const def = getPanelDef(panelId)
  const open = useStore((s) => !!s.openPanels[panelId])
  const dockPanel = useStore((s) => s.dockPanel)
  const setPanelOpen = useStore((s) => s.setPanelOpen)
  const setFloatingRect = useStore((s) => s.setFloatingRect)
  const togglePanel = useStore((s) => s.togglePanel)
  const dragRef = useRef<{ mode: 'move' | 'resize'; startX: number; startY: number; rect: FloatingRect } | null>(null)
  const Icon = def.icon

  const beginDrag = (mode: 'move' | 'resize') => (e: React.PointerEvent): void => {
    if (e.button !== 0) return
    if (mode === 'move' && (e.target as HTMLElement).closest('button')) return
    e.preventDefault()
    dragRef.current = { mode, startX: e.clientX, startY: e.clientY, rect }
    const onMove = (ev: PointerEvent): void => {
      const d = dragRef.current
      if (!d) return
      const dx = ev.clientX - d.startX
      const dy = ev.clientY - d.startY
      let next: FloatingRect
      if (d.mode === 'move') {
        next = {
          ...d.rect,
          x: clamp(d.rect.x + dx, 0, Math.max(0, window.innerWidth - 140)),
          y: clamp(d.rect.y + dy, 0, Math.max(0, window.innerHeight - 40))
        }
      } else {
        next = {
          ...d.rect,
          w: clamp(d.rect.w + dx, 280, Math.max(280, window.innerWidth - d.rect.x - 8)),
          h: clamp(d.rect.h + dy, 180, Math.max(180, window.innerHeight - d.rect.y - 8))
        }
      }
      setFloatingRect(panelId, next)
    }
    const onUp = (): void => {
      dragRef.current = null
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  const closeFloating = (): void => {
    dockPanel(panelId)
    setPanelOpen(panelId, false)
  }

  return (
    <div
      className="floating-panel"
      style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}
      role="dialog"
      aria-label={`${def.title} (painel flutuante)`}
    >
      <div className="floating-head" onPointerDown={beginDrag('move')} title="Arraste para mover o painel">
        <span className="panel-icon">
          <Icon size={14} />
        </span>
        <span className="panel-title" style={{ flex: 1 }}>
          {def.title}
        </span>
        <button
          type="button"
          className="btn sm icon ghost"
          title="Encaixar de volta no painel lateral"
          aria-label="Encaixar no painel lateral"
          onClick={() => dockPanel(panelId)}
        >
          <PanelRight size={14} />
        </button>
        <button
          type="button"
          className="btn sm icon ghost"
          title="Fechar painel"
          aria-label="Fechar painel flutuante"
          onClick={closeFloating}
        >
          <X size={14} />
        </button>
      </div>
      {open ? (
        <div className="floating-body">
          <def.Body />
        </div>
      ) : (
        <div className="floating-body">
          <div className="panel-empty">
            Painel recolhido.{' '}
            <button type="button" className="btn sm" onClick={() => togglePanel(panelId)}>
              Expandir
            </button>
          </div>
        </div>
      )}
      <div
        className="floating-resize"
        title="Arraste para redimensionar"
        onPointerDown={beginDrag('resize')}
        aria-hidden="true"
      />
    </div>
  )
}

export function FloatingPanels(): React.JSX.Element {
  const floating = useStore((s) => s.floatingPanels)
  return (
    <>
      {(Object.keys(floating) as PanelId[]).map((id) => {
        const rect = floating[id]
        return rect ? <FloatingPanel key={id} panelId={id} rect={rect} /> : null
      })}
    </>
  )
}
