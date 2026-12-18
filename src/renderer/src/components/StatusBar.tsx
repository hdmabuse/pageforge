import { FolderOpen, HardDrive, Layers, MemoryStick, PencilRuler, Radio } from 'lucide-react'
import { activeTabOf, useStore } from '../store/editorStore'
import { basename } from '../lib/util'

const MODE_LABEL: Record<string, string> = {
  design: 'Design',
  code: 'Código',
  split: 'Dividido'
}

export function StatusBar(): React.JSX.Element {
  const status = useStore((s) => s.status)
  const recording = useStore((s) => s.recording)
  const siteFolder = useStore((s) => s.siteFolder)
  const viewMode = useStore((s) => activeTabOf(s)?.viewMode ?? 'design')
  const focusArea = useStore((s) => activeTabOf(s)?.focusArea ?? 'design')
  const dirty = useStore((s) => {
    const tab = activeTabOf(s)
    return !!tab && tab.html !== tab.savedHtml
  })

  return (
    <div className="statusbar" role="status">
      <div className={`status-msg${recording?.active ? ' recording' : ''}`}>
        {recording?.active && (
          <>
            <span className="rec-dot" />
            <span>
              Gravando comando… {recording.edits.length} alteraç{recording.edits.length === 1 ? 'ão' : 'ões'}
            </span>
            <span className="faint">·</span>
          </>
        )}
        <span>{status}</span>
      </div>
      <div className="status-right">
        {dirty && (
          <span title="O documento tem alterações não salvas">
            <PencilRuler size={12} /> Não salvo
          </span>
        )}
        <span title="Modo de visualização ativo e área com foco">
          <Layers size={12} /> {MODE_LABEL[viewMode]}
          {viewMode === 'split' ? ` · foco: ${focusArea === 'design' ? 'Design' : 'Código'}` : ''}
        </span>
        <span title="Pasta do site atual">
          {siteFolder ? (
            <>
              <FolderOpen size={12} /> {basename(siteFolder)}
            </>
          ) : (
            <>
              <HardDrive size={12} /> Sem site
            </>
          )}
        </span>
        <span title="Codificação do documento">
          <MemoryStick size={12} /> UTF-8
        </span>
        <span title="Aplicação independente — não afiliada à Adobe">
          <Radio size={12} /> PageForge 0.1
        </span>
      </div>
    </div>
  )
}
