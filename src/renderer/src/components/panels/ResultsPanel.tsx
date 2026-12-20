import { useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Link2,
  Search,
  ShieldCheck,
  XCircle,
  type LucideIcon
} from 'lucide-react'
import { useStore, type ResultItem } from '../../store/editorStore'
import { runCompatReport, runLinksReport, runSearchReport, runValidationReport } from '../../lib/reportActions'

const SEV_ICON: Record<ResultItem['severity'], LucideIcon> = {
  error: XCircle,
  warning: AlertTriangle,
  info: Info,
  ok: CheckCircle2
}

export function ResultsPanel(): React.JSX.Element {
  const [query, setQuery] = useState('')
  const [regex, setRegex] = useState(false)
  const [caseSensitive, setCaseSensitive] = useState(false)
  const results = useStore((s) => s.results)

  const doSearch = (): void => runSearchReport(query, { regex, caseSensitive })

  const onClickItem = (item: ResultItem): void => {
    const st = useStore.getState()
    if (item.offset != null) st.revealInCode(item.offset, item.length ?? 0)
  }

  return (
    <div>
      <form
        className="results-search"
        onSubmit={(e) => {
          e.preventDefault()
          doSearch()
        }}
      >
        <input
          className="input"
          placeholder="Buscar texto no código…"
          aria-label="Texto para buscar no código"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button type="submit" className="btn sm primary" title="Buscar no código-fonte (Enter)">
          <Search size={12} /> Buscar
        </button>
      </form>
      <div className="results-opts">
        <label className="check-row">
          <input type="checkbox" checked={regex} onChange={(e) => setRegex(e.target.checked)} /> Expressão regular
        </label>
        <label className="check-row">
          <input type="checkbox" checked={caseSensitive} onChange={(e) => setCaseSensitive(e.target.checked)} />{' '}
          Diferenciar maiúsculas
        </label>
      </div>

      <div className="results-tabs">
        <button
          type="button"
          className="btn sm"
          title="Validar a estrutura do HTML (tags abertas/fechadas, doctype)"
          onClick={() => runValidationReport()}
        >
          <ShieldCheck size={12} /> Validar HTML
        </button>
        <button
          type="button"
          className="btn sm"
          title="Verificar links, âncoras e arquivos locais"
          onClick={() => void runLinksReport()}
        >
          <Link2 size={12} /> Verificar links
        </button>
        <button
          type="button"
          className="btn sm"
          title="Verificar recursos obsoletos ou não suportados por navegadores antigos"
          onClick={() => runCompatReport()}
        >
          <Info size={12} /> Compatibilidade
        </button>
      </div>

      {results ? (
        <>
          <div className="results-summary" role="status">
            <strong>{results.title}</strong>
            <br />
            {results.summary || 'Executando…'}
          </div>
          <div className="results-list" role="list" aria-label="Resultados do relatório">
            {results.items.length === 0 ? (
              <div className="panel-empty">Nenhum resultado para exibir.</div>
            ) : (
              results.items.map((item) => {
                const Icon = SEV_ICON[item.severity]
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="listitem"
                    className={`result-item sev-${item.severity}`}
                    title={item.offset != null ? 'Clique para abrir o trecho no editor de código' : undefined}
                    onClick={() => onClickItem(item)}
                  >
                    <span className="res-icon">
                      <Icon size={13} />
                    </span>
                    <span className="res-body">
                      <span className="res-msg" style={{ display: 'block' }}>
                        {item.message}
                      </span>
                      {item.detail && (
                        <span className="res-detail" style={{ display: 'block' }}>
                          {item.detail}
                        </span>
                      )}
                    </span>
                    {item.line != null && <span className="res-line">L{item.line}</span>}
                  </button>
                )
              })
            )}
          </div>
        </>
      ) : (
        <div className="panel-empty">
          Nenhum relatório executado ainda.
          <br />
          Use a busca acima ou os botões para validar o HTML, verificar links e âncoras, ou analisar a compatibilidade
          com navegadores.
        </div>
      )}

      <p className="panel-note">
        Os relatórios são executados sobre o documento ativo. Clique em um resultado com posição para abrir e
        selecionar o trecho correspondente no editor de código. Na verificação de links, âncoras internas são
        conferidas no próprio documento; links externos e relativos/locais são apenas classificados (o PageForge edita
        páginas isoladas e não gerencia sites nem servidores).
      </p>
    </div>
  )
}
