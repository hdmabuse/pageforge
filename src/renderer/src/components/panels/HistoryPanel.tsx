import { useEffect, useRef } from 'react'
import {
  FilePlus2,
  FolderOpen,
  History,
  Palette,
  Pencil,
  Play,
  Plus,
  Redo2,
  Square,
  Terminal,
  Trash2,
  Undo2
} from 'lucide-react'
import { activeTabOf, useStore, type HistoryEntry } from '../../store/editorStore'

function entryIcon(icon?: string): React.JSX.Element {
  switch (icon) {
    case 'new':
      return <FilePlus2 size={12} />
    case 'open':
      return <FolderOpen size={12} />
    case 'insert':
      return <Plus size={12} />
    case 'css':
      return <Palette size={12} />
    case 'command':
      return <Terminal size={12} />
    case 'edit':
      return <Pencil size={12} />
    default:
      return <History size={12} />
  }
}

function timeOf(at: number): string {
  try {
    return new Date(at).toLocaleTimeString('pt-BR', { hour12: false })
  } catch {
    return ''
  }
}

export function HistoryPanel(): React.JSX.Element {
  const tab = useStore(activeTabOf)
  const recording = useStore((s) => s.recording)
  const commands = useStore((s) => s.commands)
  const currentRef = useRef<HTMLButtonElement>(null)

  const history = tab.history
  const index = tab.historyIndex

  useEffect(() => {
    currentRef.current?.scrollIntoView({ block: 'nearest' })
  }, [index, history.length])

  const promptStop = (): void => {
    const st = useStore.getState()
    const count = st.recording?.edits.length ?? 0
    if (count === 0) {
      st.stopRecording('')
      return
    }
    st.openDialog({
      id: 'record-name',
      title: 'Gravar comando',
      description: `A gravação capturou ${count} alteração(ões). Dê um nome ao comando para reutilizá-lo quando quiser.`,
      fields: [
        {
          name: 'name',
          label: 'Nome do comando',
          type: 'text',
          value: `Comando ${st.commands.length + 1}`,
          required: true,
          full: true,
          placeholder: 'Ex.: Inserir tabela de produtos'
        }
      ],
      submitLabel: 'Salvar comando',
      onSubmit: (values) => {
        useStore.getState().stopRecording(String(values.name ?? ''))
      }
    })
  }

  const counts = `${history.length} ${history.length === 1 ? 'ação' : 'ações'}`

  return (
    <div>
      <div className="panel-toolbar">
        <button
          type="button"
          className="btn sm"
          disabled={index <= 0}
          title="Desfazer (Ctrl+Z)"
          onClick={() => useStore.getState().undo()}
        >
          <Undo2 size={13} /> Desfazer
        </button>
        <button
          type="button"
          className="btn sm"
          disabled={index >= history.length - 1}
          title="Refazer (Ctrl+Y / Ctrl+Shift+Z)"
          onClick={() => useStore.getState().redo()}
        >
          <Redo2 size={13} /> Refazer
        </button>
        <span className="spacer" />
        {!recording?.active ? (
          <button
            type="button"
            className="btn sm"
            title="Gravar as próximas alterações como um comando reutilizável"
            onClick={() => useStore.getState().startRecording()}
          >
            <Square size={11} style={{ color: 'var(--red)', fill: 'var(--red)' }} /> Gravar…
          </button>
        ) : (
          <>
            <button type="button" className="btn sm danger" onClick={() => useStore.getState().cancelRecording()}>
              Cancelar
            </button>
            <button type="button" className="btn sm primary" onClick={promptStop} title="Encerrar a gravação e salvar o comando">
              <Square size={11} style={{ fill: 'currentColor' }} /> Parar e salvar
            </button>
          </>
        )}
      </div>

      {recording?.active && (
        <div
          className="panel-note"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            color: '#ffb3b3',
            marginTop: 0,
            marginBottom: 7
          }}
        >
          <span className="rec-dot" /> Gravando comando… {recording.edits.length} alteração(ões) capturada(s). Desfazer
          ou refazer cancela a gravação.
        </div>
      )}

      <div className="hist-list" role="list" aria-label="Histórico de ações">
        {history.map((entry: HistoryEntry, i: number) => {
          const isCurrent = i === index
          const isUndone = i > index
          return (
            <button
              key={entry.id}
              ref={isCurrent ? currentRef : undefined}
              type="button"
              role="listitem"
              className={`hist-item${isCurrent ? ' current' : ''}${isUndone ? ' undone' : ''}`}
              title={isUndone ? 'Ação desfeita — clique para refazer até aqui' : `Ir para esta ação (${entry.label})`}
              onClick={() => useStore.getState().jumpHistory(i)}
            >
              <span className="hist-icon">{entryIcon(entry.icon)}</span>
              <span className="hist-label">{entry.label}</span>
              <span className="hist-time">{timeOf(entry.at)}</span>
            </button>
          )
        })}
      </div>
      <div className="panel-note" style={{ marginTop: 0 }}>
        {counts} no histórico. Clique em qualquer entrada para voltar ou avançar até ela; ações à direita da atual
        estão desfeitas e podem ser refeitas.
      </div>

      <div className="hist-section-title">Comandos gravados ({commands.length})</div>
      {commands.length === 0 ? (
        <div className="panel-empty" style={{ padding: '6px 4px' }}>
          Nenhum comando gravado. Clique em <strong>Gravar…</strong>, faça as alterações desejadas, pare a gravação e
          salve a sequência para executá-la novamente quando quiser.
        </div>
      ) : (
        commands.map((cmd) => (
          <div className="cmd-item" key={cmd.id}>
            <Terminal size={13} style={{ color: 'var(--accent-strong)', flex: '0 0 13px' }} />
            <span className="cmd-name" title={cmd.name}>
              {cmd.name}
            </span>
            <span className="cmd-meta">{cmd.edits.length} passos</span>
            <button
              type="button"
              className="btn sm icon ghost"
              title={recording?.active ? 'Pare a gravação antes de executar um comando' : 'Executar comando no documento atual'}
              aria-label={`Executar comando ${cmd.name}`}
              disabled={!!recording?.active}
              onClick={() => useStore.getState().replayCommand(cmd.id)}
            >
              <Play size={13} />
            </button>
            <button
              type="button"
              className="btn sm icon ghost"
              title="Excluir comando"
              aria-label={`Excluir comando ${cmd.name}`}
              onClick={() => useStore.getState().removeCommand(cmd.id)}
            >
              <Trash2 size={13} />
            </button>
          </div>
        ))
      )}
      <p className="panel-note">
        Um comando é uma sequência de edições gravadas (inserções, propriedades, formatação). A execução reaplica os
        mesmos passos no documento atual, como uma única ação no histórico.
      </p>
    </div>
  )
}
