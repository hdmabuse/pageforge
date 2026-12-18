import type { LucideIcon } from 'lucide-react'
import { BookOpen, Frame, History, Layers, ListChecks, Palette, Tag, Zap } from 'lucide-react'
import type { PanelId } from '../../store/editorStore'
import { BehaviorsPanel } from './BehaviorsPanel'
import { CssStylesPanel } from './CssStylesPanel'
import { FramesPanel } from './FramesPanel'
import { HistoryPanel } from './HistoryPanel'
import { LayersPanel } from './LayersPanel'
import { ReferencePanel } from './ReferencePanel'
import { ResultsPanel } from './ResultsPanel'
import { TagInspectorPanel } from './TagInspectorPanel'

export interface PanelDef {
  id: PanelId
  title: string
  icon: LucideIcon
  Body: React.ComponentType
  /** Limita a altura do corpo com rolagem própria (listas longas). */
  scroll?: boolean
}

export const PANEL_DEFS: PanelDef[] = [
  { id: 'css', title: 'Estilos CSS', icon: Palette, Body: CssStylesPanel },
  { id: 'layers', title: 'Elementos AP (Camadas)', icon: Layers, Body: LayersPanel, scroll: true },
  { id: 'behaviors', title: 'Comportamentos', icon: Zap, Body: BehaviorsPanel },
  { id: 'history', title: 'Histórico', icon: History, Body: HistoryPanel, scroll: true },
  { id: 'reference', title: 'Referência', icon: BookOpen, Body: ReferencePanel },
  { id: 'tagInspector', title: 'Inspetor de Tags', icon: Tag, Body: TagInspectorPanel, scroll: true },
  { id: 'frames', title: 'Frames', icon: Frame, Body: FramesPanel },
  { id: 'results', title: 'Resultados', icon: ListChecks, Body: ResultsPanel }
]

export function getPanelDef(id: PanelId): PanelDef {
  return PANEL_DEFS.find((d) => d.id === id) ?? PANEL_DEFS[0]
}
