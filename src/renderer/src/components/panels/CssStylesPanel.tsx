import { useMemo, useState } from 'react'
import { Pencil, Plus, Trash2, X } from 'lucide-react'
import { activeTabOf, useStore } from '../../store/editorStore'
import { getElementByPath, parseHtmlDocument } from '../../lib/htmlDom'
import {
  COMMON_CSS_PROPERTIES,
  formatRuleCss,
  readStyleSheetInfo,
  suggestSelector,
  validateSelector,
  writeStyleRules,
  type CssRule
} from '../../lib/cssRules'

interface DraftDeclaration {
  property: string
  value: string
}

interface EditingState {
  mode: 'new' | 'edit'
  sourceIndex: number | null
  originalSelector: string | null
  selector: string
  declarations: DraftDeclaration[]
}

function safeMatches(el: Element, selector: string): boolean {
  try {
    return el.matches(selector)
  } catch {
    // Seletores com pseudo-elementos (::before etc.) não são "casáveis" via matches();
    // removemos o pseudo-elemento para verificar a parte estrutural.
    try {
      const stripped = selector.replace(/::?(before|after|first-line|first-letter|marker|selection|placeholder)\b/gi, '')
      return stripped.trim() ? el.matches(stripped) : false
    } catch {
      return false
    }
  }
}

export function CssStylesPanel(): React.JSX.Element {
  const html = useStore((s) => activeTabOf(s)?.html ?? '')
  const sel = useStore((s) => activeTabOf(s)?.selection ?? null)
  const [mode, setMode] = useState<'all' | 'applied'>('all')
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
  const [editing, setEditing] = useState<EditingState | null>(null)
  const [error, setError] = useState<string | null>(null)

  const info = useMemo(() => readStyleSheetInfo(html), [html])

  const applied = useMemo<Array<{ rule: CssRule; index: number }>>(() => {
    if (mode !== 'applied') return []
    if (!sel || sel.path === null) return []
    try {
      const doc = parseHtmlDocument(html)
      const el = getElementByPath(doc, sel.path)
      if (!el) return []
      return info.rules
        .map((rule, index) => ({ rule, index }))
        .filter(({ rule }) => !rule.raw && safeMatches(el, rule.selector))
    } catch {
      return []
    }
  }, [mode, sel, html, info])

  const pathKey = sel?.path ? sel.path.join('.') : 'null'
  const selectionDoc = useMemo(() => {
    if (!sel || sel.path === null) return null
    try {
      return getElementByPath(parseHtmlDocument(html), sel.path)
    } catch {
      return null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [html, pathKey, sel?.inBody])

  const suggestion = useMemo(() => {
    if (sel) return suggestSelector(sel.tag, sel.attrs)
    const first = info.rules.find((r) => !r.raw)
    return first?.selector ?? 'p'
  }, [sel, info])

  const selectedRule =
    selectedIndex != null && info.rules[selectedIndex] ? info.rules[selectedIndex] : null

  const startNew = (): void => {
    setError(null)
    setEditing({
      mode: 'new',
      sourceIndex: null,
      originalSelector: null,
      selector: suggestion,
      declarations: [{ property: 'color', value: '' }]
    })
  }

  const startEdit = (index: number): void => {
    const rule = info.rules[index]
    if (!rule) return
    if (rule.raw) {
      setError('Regras especiais (@media, @font-face, @keyframes…) não podem ser editadas neste formulário. Edite-as no modo Código.')
      return
    }
    setError(null)
    setSelectedIndex(index)
    setEditing({
      mode: 'edit',
      sourceIndex: index,
      originalSelector: rule.selector,
      selector: rule.selector,
      declarations: rule.declarations.map((d) => ({ property: d.property, value: `${d.value}${d.important ? ' !important' : ''}` }))
    })
  }

  const updateDeclaration = (index: number, patch: Partial<DraftDeclaration>): void => {
    setEditing((prev) =>
      prev
        ? { ...prev, declarations: prev.declarations.map((d, i) => (i === index ? { ...d, ...patch } : d)) }
        : prev
    )
  }

  const parseDeclaration = (d: DraftDeclaration): { property: string; value: string; important: boolean } | null => {
    const property = d.property.trim().toLowerCase()
    let value = d.value.trim()
    if (!property || !value) return null
    let important = false
    if (/!important\s*$/i.test(value)) {
      important = true
      value = value.replace(/!important\s*$/i, '').trim()
    }
    if (!value) return null
    return { property, value, important }
  }

  const save = (): void => {
    if (!editing) return
    const selectorError = validateSelector(editing.selector)
    if (selectorError) {
      setError(selectorError)
      return
    }
    const declarations = editing.declarations
      .map(parseDeclaration)
      .filter((d): d is { property: string; value: string; important: boolean } => d !== null)
    if (declarations.length === 0) {
      setError('Adicione ao menos uma declaração com propriedade e valor (ex.: color: #333333).')
      return
    }
    const newRule: CssRule = {
      selector: editing.selector.trim(),
      declarations: declarations.map((d) => ({ property: d.property, value: d.value, important: d.important || undefined }))
    }
    const store = useStore.getState()
    const tab = activeTabOf(store)
    const base = readStyleSheetInfo(tab.html).rules
    let targetIndex = -1
    if (editing.mode === 'new') {
      base.push(newRule)
      targetIndex = base.length - 1
    } else {
      targetIndex = base.findIndex((r) => !r.raw && r.selector === editing.originalSelector)
      if (targetIndex >= 0) base[targetIndex] = newRule
      else {
        base.push(newRule)
        targetIndex = base.length - 1
      }
    }
    const nextHtml = writeStyleRules(tab.html, base)
    store.setHtml(nextHtml, editing.mode === 'new' ? 'CSS: nova regra' : 'CSS: editar regra', { icon: 'css' })
    store.statusMessage(
      editing.mode === 'new'
        ? `Regra CSS criada: ${newRule.selector} (${newRule.declarations.length} declarações).`
        : `Regra CSS atualizada: ${newRule.selector}.`
    )
    setSelectedIndex(targetIndex)
    setEditing(null)
    setError(null)
  }

  const removeRule = (index: number): void => {
    const store = useStore.getState()
    const tab = activeTabOf(store)
    const base = readStyleSheetInfo(tab.html).rules.slice()
    const removed = base[index]
    if (!removed) return
    base.splice(index, 1)
    const nextHtml = writeStyleRules(tab.html, base)
    store.setHtml(nextHtml, 'CSS: remover regra', { icon: 'edit' })
    store.statusMessage(`Regra CSS removida: ${removed.selector}.`)
    setSelectedIndex(null)
    if (editing?.mode === 'edit' && editing.originalSelector === removed.selector) setEditing(null)
    setError(null)
  }

  const previewRule: CssRule | null = editing
    ? {
        selector: editing.selector.trim() || 'seletor',
        declarations: editing.declarations
          .map(parseDeclaration)
          .filter((d): d is { property: string; value: string; important: boolean } => d !== null)
          .map((d) => ({ property: d.property, value: d.value, important: d.important || undefined }))
      }
    : null

  const list =
    mode === 'applied' ? applied : info.rules.map((rule, index) => ({ rule, index }))

  return (
    <div className="css-panel">
      {editing && previewRule && (
        <div className="css-form">
          <div className="css-form-title">
            {editing.mode === 'new' ? 'Nova regra CSS' : `Editar regra: ${editing.originalSelector}`}
          </div>
          <div className="field" style={{ marginBottom: 8 }}>
            <label>Seletor</label>
            <input
              className="input mono"
              value={editing.selector}
              placeholder="p, .destaque, #conteudo, table td"
              autoFocus
              onChange={(e) => setEditing({ ...editing, selector: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === 'Enter') save()
              }}
            />
            <span className="hint">
              Aplicado a: {selectionDoc ? `<${sel?.tag}> selecionado` : 'elementos que correspondem ao seletor'}.
              {editing.mode === 'new' && suggestion && suggestion !== editing.selector && (
                <>
                  {' '}
                  <button
                    type="button"
                    className="btn sm ghost"
                    style={{ height: 20, padding: '0 4px' }}
                    onClick={() => setEditing({ ...editing, selector: suggestion })}
                  >
                    Usar sugestão “{suggestion}”
                  </button>
                </>
              )}
            </span>
          </div>

          <div className="field-label" style={{ marginBottom: 4 }}>
            Declarações
          </div>
          {editing.declarations.map((decl, index) => (
            <div className="css-decl-row" key={index}>
              <input
                list="pf-css-props"
                className="input mono decl-prop"
                value={decl.property}
                placeholder="propriedade"
                aria-label="Propriedade CSS"
                onChange={(e) => updateDeclaration(index, { property: e.target.value })}
              />
              <input
                className="input mono decl-val"
                value={decl.value}
                placeholder="valor (ex.: #c0392b ou 16px)"
                aria-label="Valor da propriedade"
                onChange={(e) => updateDeclaration(index, { value: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') save()
                }}
              />
              <button
                type="button"
                className="btn sm icon ghost"
                title="Remover declaração"
                onClick={() =>
                  setEditing({ ...editing, declarations: editing.declarations.filter((_, i) => i !== index) })
                }
              >
                <X size={13} />
              </button>
            </div>
          ))}
          <datalist id="pf-css-props">
            {COMMON_CSS_PROPERTIES.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
          <button
            type="button"
            className="btn sm ghost"
            onClick={() => setEditing({ ...editing, declarations: [...editing.declarations, { property: '', value: '' }] })}
          >
            <Plus size={12} /> Adicionar propriedade
          </button>

          <div className="modal-preview" style={{ marginTop: 8 }}>
            <div className="preview-label">Pré-visualização da regra</div>
            {formatRuleCss(previewRule)}
          </div>

          {error && (
            <div role="alert" style={{ color: 'var(--red)', fontSize: 11.5, marginTop: 7, lineHeight: 1.4 }}>
              {error}
            </div>
          )}

          <div className="css-form-actions">
            <button
              type="button"
              className="btn sm"
              onClick={() => {
                setEditing(null)
                setError(null)
              }}
            >
              Cancelar
            </button>
            <button type="button" className="btn sm primary" onClick={save}>
              Salvar regra
            </button>
          </div>
        </div>
      )}

      <div className="css-mode" role="tablist" aria-label="Modo de exibição das regras">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'all'}
          className={mode === 'all' ? 'active' : ''}
          onClick={() => setMode('all')}
        >
          Todas as regras ({info.rules.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'applied'}
          className={mode === 'applied' ? 'active' : ''}
          onClick={() => setMode('applied')}
        >
          Aplicadas ao elemento
        </button>
      </div>

      {!editing && (
        <div className="panel-toolbar">
          <button type="button" className="btn sm" onClick={startNew} title="Criar uma nova regra CSS">
            <Plus size={13} /> Nova regra
          </button>
          <button
            type="button"
            className="btn sm"
            disabled={!selectedRule}
            onClick={() => selectedIndex != null && startEdit(selectedIndex)}
            title="Editar a regra selecionada"
          >
            <Pencil size={12} /> Editar
          </button>
          <button
            type="button"
            className="btn sm danger"
            disabled={!selectedRule}
            onClick={() => selectedIndex != null && removeRule(selectedIndex)}
            title="Excluir a regra selecionada"
          >
            <Trash2 size={12} /> Excluir
          </button>
        </div>
      )}

      {error && !editing && (
        <div role="alert" className="panel-note" style={{ color: 'var(--red)', marginBottom: 7 }}>
          {error}
        </div>
      )}

      <div className="css-list">
        {list.length === 0 ? (
          <div className="panel-empty">
            {mode === 'applied' ? (
              !selectionDoc ? (
                'Selecione um elemento no documento para ver quais regras deste bloco <style> se aplicam a ele.'
              ) : (
                'Nenhuma regra do primeiro bloco <style> corresponde ao elemento selecionado.'
              )
            ) : info.hasStyle ? (
              'O primeiro bloco <style> está vazio. Clique em “Nova regra” para criar uma regra de formatação sem escrever CSS.'
            ) : (
              'O documento ainda não possui um bloco <style>. A primeira regra criada adicionará um ao <head>.'
            )}
          </div>
        ) : (
          list.map(({ rule, index }) => {
            const isRaw = !!rule.raw
            const label = isRaw ? `Regra especial` : rule.selector
            return (
              <div
                key={`${index}-${rule.selector}`}
                className={`css-rule${selectedIndex === index ? ' selected' : ''}`}
                role="button"
                tabIndex={0}
                title={isRaw ? 'Regra especial: edite no modo Código' : 'Clique para selecionar; duplo clique para editar'}
                onClick={() => setSelectedIndex(index)}
                onDoubleClick={() => startEdit(index)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setSelectedIndex(index)
                }}
              >
                <div className="css-rule-selector">
                  <span className="ellipsis" style={{ minWidth: 0 }} title={isRaw ? rule.raw?.slice(0, 120) : rule.selector}>
                    {label}
                  </span>
                  {mode === 'applied' && <span className="match-badge">corresponde</span>}
                  {isRaw && <span className="tag-pill">@ regra</span>}
                </div>
                {isRaw ? (
                  <div className="css-decl" style={{ whiteSpace: 'pre-wrap', maxHeight: 60, overflow: 'hidden' }}>
                    {rule.raw?.slice(0, 200)}
                    {(rule.raw?.length ?? 0) > 200 ? '…' : ''}
                  </div>
                ) : rule.declarations.length === 0 ? (
                  <div className="css-decl faint">(sem declarações)</div>
                ) : (
                  rule.declarations.map((decl, i) => (
                    <div className="css-decl" key={i}>
                      <span className="prop">{decl.property}</span>: <span className="val">{decl.value}</span>
                      {decl.important ? ' !important' : ''};
                    </div>
                  ))
                )}
              </div>
            )
          })
        )}
      </div>

      <p className="panel-note">
        Este painel cria e edita regras sem exigir sintaxe CSS: informe o seletor e as declarações. As regras são
        gravadas no primeiro bloco &lt;style&gt; do documento
        {info.blockCount > 1 ? ` (há ${info.blockCount} blocos <style>; os demais não são editados aqui)` : ''}. Regras
        de folhas externas não aparecem aqui.
      </p>
    </div>
  )
}
