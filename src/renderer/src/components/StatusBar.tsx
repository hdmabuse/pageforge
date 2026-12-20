import { FileText, Layers, MemoryStick, PencilRuler, Radio } from 'lucide-react'
import { activeTabOf, useStore } from '../store/editorStore'

const MODE_LABEL: Record<string, string> = {
  design: 'Design',
  code: 'Código',
  split: 'Dividido'
}

export function StatusBar(): React.JSX.Element {
  const status = useStore((s) => s.status)
  const recording = useStore((s) => s.recording)
  const viewMode = useStore((s) => activeTabOf(s)?.viewMode ?? 'design')
  const focusArea = useStore((s) => activeTabOf(s)?.focusArea ?? 'design')
  const sourceFormat = useStore((s) => activeTabOf(s)?.sourceFormat ?? 'html')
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
        {sourceFormat === 'markdown' && (
          <span title="Arquivo Markdown: o editor converte para HTML e grava de volta em Markdown ao salvar">
            <FileText size={12} /> Markdown
          </span>
        )}
        <span title="Codificação do documento">
          <MemoryStick size={12} /> UTF-8
        </span>
        <span title="Aplicação independente — não afiliada à Adobe">
          <Radio size={12} /> PageForge
        </span>
      </div>
    </div>
  )
}
