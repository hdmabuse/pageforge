import { useMemo, useState } from 'react'
import { BookOpen, ExternalLink, Search } from 'lucide-react'
import {
  REFERENCE,
  REFERENCE_CATEGORIES,
  type ReferenceCategory,
  type ReferenceEntry
} from '../../lib/referenceData'

interface IndexedEntry extends ReferenceEntry {
  cat: ReferenceCategory
}

const CAT_LABEL: Record<ReferenceCategory, string> = {
  html: 'HTML',
  css: 'CSS',
  js: 'JavaScript'
}

export function ReferencePanel(): React.JSX.Element {
  const [category, setCategory] = useState<ReferenceCategory>('html')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<{ cat: ReferenceCategory; name: string }>({
    cat: 'html',
    name: REFERENCE.html[0].name
  })

  const all = useMemo<IndexedEntry[]>(
    () =>
      (Object.keys(REFERENCE) as ReferenceCategory[]).flatMap((cat) =>
        REFERENCE[cat].map((entry) => ({ ...entry, cat }))
      ),
    []
  )

  const filtered = useMemo<IndexedEntry[]>(() => {
    const q = query.trim().toLowerCase()
    if (q) {
      return all
        .filter(
          (e) =>
            e.name.toLowerCase().includes(q) ||
            e.summary.toLowerCase().includes(q) ||
            e.kind.toLowerCase().includes(q)
        )
        .slice(0, 80)
    }
    return REFERENCE[category].map((entry) => ({ ...entry, cat: category }))
  }, [all, query, category])

  const current: IndexedEntry | undefined =
    filtered.find((e) => e.cat === selected.cat && e.name === selected.name) ?? filtered[0]

  const chooseCategory = (cat: ReferenceCategory): void => {
    setCategory(cat)
    setQuery('')
    setSelected({ cat, name: REFERENCE[cat][0].name })
  }

  return (
    <div>
      <div className="ref-search">
        <Search size={13} />
        <input
          className="input"
          placeholder="Buscar em HTML, CSS e JavaScript…"
          aria-label="Buscar na referência"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <div className="ref-cats" role="tablist" aria-label="Categoria da referência">
        {REFERENCE_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            role="tab"
            aria-selected={!query && category === cat.id}
            className={!query && category === cat.id ? 'active' : ''}
            onClick={() => chooseCategory(cat.id)}
          >
            {cat.label}
          </button>
        ))}
      </div>

      <div className="ref-list" role="listbox" aria-label="Termos da referência">
        {filtered.length === 0 ? (
          <div className="panel-empty" style={{ padding: '12px 8px' }}>
            Nenhum termo encontrado para “{query.trim()}”. Tente outra palavra (ex.: tabela, fonte, evento, cor).
          </div>
        ) : (
          filtered.map((entry) => {
            const active = current && entry.cat === current.cat && entry.name === current.name
            return (
              <button
                key={`${entry.cat}-${entry.name}`}
                type="button"
                role="option"
                aria-selected={!!active}
                className={`ref-term${active ? ' active' : ''}`}
                title={entry.summary}
                onClick={() => setSelected({ cat: entry.cat, name: entry.name })}
              >
                {query.trim() ? `${CAT_LABEL[entry.cat]} · ${entry.name}` : entry.name}
              </button>
            )
          })
        )}
      </div>

      {current ? (
        <div className="ref-detail">
          <h4>{current.name}</h4>
          <div className="ref-kind">
            {CAT_LABEL[current.cat]} · {current.kind}
          </div>
          <p>{current.summary}</p>
          <div className="ref-label">Sintaxe</div>
          <div className="ref-syntax">{current.syntax}</div>
          {current.example && (
            <>
              <div className="ref-label">Exemplo</div>
              <div className="ref-example">{current.example}</div>
            </>
          )}
          {current.notes && current.notes.length > 0 && (
            <>
              <div className="ref-label">Observações</div>
              <ul>
                {current.notes.map((note, i) => (
                  <li key={i}>{note}</li>
                ))}
              </ul>
            </>
          )}
          {current.link && (
            <button
              type="button"
              className="btn sm"
              title="Abrir a documentação completa no navegador padrão"
              onClick={() => void window.pageforge?.openExternal(current.link as string)}
            >
              <ExternalLink size={12} /> Ver no navegador (MDN)
            </button>
          )}
        </div>
      ) : (
        <div className="panel-empty">
          <BookOpen size={15} style={{ verticalAlign: 'middle', marginRight: 5 }} />
          Digite um termo para consultar o manual.
        </div>
      )}
      <p className="panel-note">
        Manual de consulta interno de HTML, CSS e JavaScript. A busca percorre as três linguagens; sem busca, os
        termos são listados por categoria.
      </p>
    </div>
  )
}
