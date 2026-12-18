import { useMemo, useState } from 'react'
import { Plus, Tag, Trash2 } from 'lucide-react'
import { activeTabOf, useStore } from '../../store/editorStore'
import { describeElement, getElementByPath, parseHtmlDocument } from '../../lib/htmlDom'
import { DraftInput } from '../controls'

const ATTR_NAME_RE = /^[a-zA-Z_:][-a-zA-Z0-9_:.]*$/

export function TagInspectorPanel(): React.JSX.Element {
  const html = useStore((s) => activeTabOf(s)?.html ?? '')
  const sel = useStore((s) => activeTabOf(s)?.selection ?? null)
  const [newName, setNewName] = useState('')
  const [newValue, setNewValue] = useState('')
  const [error, setError] = useState<string | null>(null)

  const pathKey = sel?.path ? sel.path.join('.') : 'null'
  const el = useMemo(() => {
    if (!sel || sel.path === null) return null
    try {
      const doc = parseHtmlDocument(html)
      return getElementByPath(doc, sel.path)
    } catch {
      return null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [html, pathKey, sel?.inBody])

  const attrs = useMemo(() => {
    if (!el) return [] as Array<[string, string]>
    return Object.entries(describeElement(el))
  }, [el])

  if (!sel) {
    return (
      <div className="panel-empty">
        Nenhum elemento selecionado.
        <br />
        Selecione um elemento no Design, na barra de tags ou posicione o cursor no Código.
      </div>
    )
  }

  if (!el || sel.path === null) {
    return (
      <div className="panel-empty">
        O elemento selecionado ({`<${sel.tag}>`}) está fora do corpo do documento. Posicione o cursor no Código
        dentro de um elemento do &lt;body&gt; para inspecionar seus atributos.
      </div>
    )
  }

  const tag = el.tagName.toLowerCase()
  const apply = (fn: (node: Element) => void, label: string, key?: string): void => {
    useStore.getState().applyToSelected(fn, label, { coalesceKey: key })
  }

  const commitValue = (name: string, value: string): void => {
    apply((node) => node.setAttribute(name, value), `Atributo: ${name}`, `attr:${name}`)
  }

  const removeAttr = (name: string): void => {
    apply((node) => node.removeAttribute(name), `Remover atributo: ${name}`)
  }

  const addAttr = (): void => {
    const name = newName.trim().toLowerCase()
    if (!ATTR_NAME_RE.test(name)) {
      setError('Nome de atributo inválido. Use letras, dígitos, hífen, sublinhado ou dois-pontos (ex.: data-id, aria-label).')
      return
    }
    if (attrs.some(([n]) => n.toLowerCase() === name)) {
      setError(`O atributo "${name}" já existe neste elemento; edite o valor na tabela.`)
      return
    }
    setError(null)
    apply((node) => node.setAttribute(name, newValue), `Adicionar atributo: ${name}`)
    setNewName('')
    setNewValue('')
  }

  return (
    <div>
      <div className="panel-toolbar" style={{ justifyContent: 'space-between' }}>
        <span className="tag-pill accent">
          <Tag size={11} /> &lt;{tag}&gt;
        </span>
        <span className="faint" style={{ fontSize: 11 }}>
          {attrs.length} atributo{attrs.length === 1 ? '' : 's'}
        </span>
      </div>

      {attrs.length === 0 ? (
        <div className="panel-empty" style={{ padding: '8px 4px' }}>
          Este elemento não possui atributos.
        </div>
      ) : (
        <table className="attr-table" aria-label="Atributos do elemento selecionado">
          <tbody>
            {attrs.map(([name, value]) => (
              <tr key={name}>
                <td className="attr-name">
                  <span className="mono" style={{ color: '#f6b26b', fontSize: 11, wordBreak: 'break-all' }}>
                    {name}
                  </span>
                </td>
                <td>
                  <DraftInput
                    value={value}
                    className="mono input-xs"
                    aria-label={`Valor do atributo ${name}`}
                    onCommit={(v) => commitValue(name, v)}
                  />
                </td>
                <td className="attr-del">
                  <button
                    type="button"
                    className="btn sm icon ghost"
                    title={`Remover atributo ${name}`}
                    aria-label={`Remover atributo ${name}`}
                    onClick={() => removeAttr(name)}
                  >
                    <Trash2 size={12} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <div className="field-label" style={{ marginBottom: 4 }}>
        Adicionar atributo
      </div>
      <div className="attr-add" style={{ marginBottom: 5 }}>
        <input
          className="input mono input-xs"
          placeholder="nome"
          aria-label="Nome do novo atributo"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') addAttr()
          }}
        />
        <input
          className="input mono input-xs"
          placeholder="valor"
          aria-label="Valor do novo atributo"
          value={newValue}
          onChange={(e) => setNewValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') addAttr()
          }}
        />
        <button type="button" className="btn sm icon" title="Adicionar atributo" aria-label="Adicionar atributo" onClick={addAttr}>
          <Plus size={13} />
        </button>
      </div>
      {error && (
        <div role="alert" style={{ color: 'var(--red)', fontSize: 11, lineHeight: 1.4, marginBottom: 5 }}>
          {error}
        </div>
      )}
      <p className="panel-note">
        Todos os atributos da tag selecionada em forma de tabela editável: altere o valor e pressione Enter ou saia do
        campo; use a lixeira para remover. As alterações são aplicadas imediatamente ao documento.
      </p>
    </div>
  )
}
