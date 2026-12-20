import { Code2, Columns2, Download, Eye, ExternalLink, FileCode2, FileText, Redo2, Save, Undo2 } from 'lucide-react'
import { activeTabOf, useStore, type ViewMode } from '../store/editorStore'
import { CodeEditor } from './CodeEditor'
import { DesignCanvas } from './DesignCanvas'
import { PropertiesInspector } from './PropertiesInspector'
import { TagBar } from './TagBar'

const VIEW_MODES: Array<{ id: ViewMode; label: string; title: string; icon: typeof Eye }> = [
  { id: 'design', label: 'Design', title: 'Modo Design: edite a página visualmente (Ctrl+1)', icon: Eye },
  { id: 'code', label: 'Código', title: 'Modo Código: edite o HTML puro com realce de sintaxe (Ctrl+2)', icon: Code2 },
  { id: 'split', label: 'Dividido', title: 'Modo Dividido: Design e Código lado a lado, com seleção sincronizada (Ctrl+3)', icon: Columns2 }
]

export function DocumentWindow(): React.JSX.Element {
  const tab = useStore(activeTabOf)
  const setViewMode = useStore((s) => s.setViewMode)
  const undo = useStore((s) => s.undo)
  const redo = useStore((s) => s.redo)
  const saveActive = useStore((s) => s.saveActive)
  const exportSingleFileHtml = useStore((s) => s.exportSingleFileHtml)
  const previewActive = useStore((s) => s.previewActive)

  const canUndo = tab.historyIndex > 0
  const canRedo = tab.historyIndex < tab.history.length - 1
  const dirty = tab.html !== tab.savedHtml

  return (
    <div className="doc-window">
      <div className="doc-toolbar">
        <div className="seg" role="tablist" aria-label="Modo de visualização do documento">
          {VIEW_MODES.map((mode) => {
            const Icon = mode.icon
            return (
              <button
                key={mode.id}
                type="button"
                role="tab"
                aria-selected={tab.viewMode === mode.id}
                className={tab.viewMode === mode.id ? 'active' : ''}
                title={mode.title}
                onClick={() => setViewMode(mode.id)}
              >
                <Icon size={13} /> {mode.label}
              </button>
            )
          })}
        </div>

        <div className="toolbar-divider" />

        <button
          type="button"
          className="btn sm icon ghost"
          title="Desfazer (Ctrl+Z)"
          aria-label="Desfazer"
          disabled={!canUndo}
          onClick={() => undo()}
        >
          <Undo2 size={15} />
        </button>
        <button
          type="button"
          className="btn sm icon ghost"
          title="Refazer (Ctrl+Y ou Ctrl+Shift+Z)"
          aria-label="Refazer"
          disabled={!canRedo}
          onClick={() => redo()}
        >
          <Redo2 size={15} />
        </button>

        <div className="toolbar-divider" />

        <div className="doc-name">
          <FileCode2 size={13} style={{ flex: '0 0 13px', color: 'var(--text-faint)' }} />
          <strong className="ellipsis">{tab.title}</strong>
          {tab.sourceFormat === 'markdown' && (
            <span
              className="tag-pill accent"
              title="Arquivo Markdown: o editor converte para HTML e grava de volta em Markdown ao salvar"
            >
              <FileText size={10} /> MD
            </span>
          )}
          {dirty && <span className="tab-dot" title="Alterações não salvas" />}
          {tab.filePath && (
            <span className="faint ellipsis" title={tab.filePath} style={{ fontSize: 11, maxWidth: 280 }}>
              {tab.filePath}
            </span>
          )}
        </div>

        <span className="spacer" />

        {tab.viewMode === 'split' && (
          <span className="tag-pill" title="A área com foco recebe as inserções da barra Inserir">
            foco: {tab.focusArea === 'design' ? 'Design' : 'Código'}
          </span>
        )}
        <button
          type="button"
          className="btn sm"
          title="Exportar como HTML único: um só arquivo .html com texto e imagens embutidas, limpo para leitura por pessoas e LLMs"
          onClick={() => void exportSingleFileHtml()}
        >
          <Download size={13} /> Exportar HTML
        </button>
        <button
          type="button"
          className="btn sm"
          title="Salvar o documento (Ctrl+S). Arquivos .md são gravados como Markdown; os demais, como HTML."
          onClick={() => void saveActive()}
        >
          <Save size={13} /> Salvar
        </button>
        <button
          type="button"
          className="btn sm"
          title="Abrir o documento no navegador padrão para visualização (F5)"
          onClick={() => void previewActive()}
        >
          <ExternalLink size={13} /> Visualizar
        </button>
      </div>

      <div className="editor-area">
        {(tab.viewMode === 'design' || tab.viewMode === 'split') && <DesignCanvas key={`design-${tab.id}`} />}
        {(tab.viewMode === 'code' || tab.viewMode === 'split') && (
          <div className="pane code-pane" aria-label="Editor de código">
            <CodeEditor key={`code-${tab.id}`} />
          </div>
        )}
      </div>

      <TagBar />
      <PropertiesInspector />
    </div>
  )
}
