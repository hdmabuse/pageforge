import { activeTabOf, useStore, type ResultItem, type ResultsState } from '../store/editorStore'
import { checkCompatibility, collectLinks, runSearch, validateHtml, type SearchOptions } from './reports'
import { lineColumnAt } from './sourceMap'
import { uid } from './util'

/** Publica um relatório no store e garante que o painel Resultados esteja visível. */
function finish(state: ResultsState): void {
  const st = useStore.getState()
  st.setResults(state)
  if (!st.floatingPanels.results) st.setDockOpen(true)
  st.setPanelOpen('results', true)
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

export function runSearchReport(query: string, options: SearchOptions = {}): void {
  const st = useStore.getState()
  const tab = activeTabOf(st)
  const outcome = runSearch(tab.html, query, options)
  const items: ResultItem[] = outcome.error
    ? [{ id: uid('r'), severity: 'error', message: outcome.error }]
    : outcome.items
  finish({ kind: 'search', title: 'Busca no código', summary: outcome.summary, items, query })
  st.statusMessage(`Busca: ${outcome.summary}`)
}

export function runValidationReport(): void {
  const st = useStore.getState()
  const tab = activeTabOf(st)
  const outcome = validateHtml(tab.html)
  finish({ kind: 'validation', title: 'Validação de HTML', summary: outcome.summary, items: outcome.items })
  st.statusMessage(`Validação de HTML: ${outcome.summary}`)
}

export function runCompatReport(): void {
  const st = useStore.getState()
  const tab = activeTabOf(st)
  const outcome = checkCompatibility(tab.html)
  finish({ kind: 'compat', title: 'Compatibilidade com navegadores', summary: outcome.summary, items: outcome.items })
  st.statusMessage(`Compatibilidade: ${outcome.summary}`)
}

/**
 * Verificação de links do documento isolado:
 *  - âncoras internas (`#id`) são conferidas no próprio documento;
 *  - links externos (http/https, mailto, tel etc.) são apenas classificados;
 *  - links relativos/locais são listados como não verificados (não há gestão de sites/servidores).
 */
export function runLinksReport(): void {
  const st = useStore.getState()
  const tab = activeTabOf(st)
  const html = tab.html
  finish({ kind: 'links', title: 'Verificação de links', summary: 'Analisando links…', items: [] })

  const refs = collectLinks(html)
  const ids = new Set<string>()
  const idRe = /\s(?:id|name)\s*=\s*["']([^"']+)["']/gi
  let im: RegExpExecArray | null
  while ((im = idRe.exec(html)) !== null) ids.add(im[1])

  const out: ResultItem[] = []
  for (const ref of refs) {
    const value = ref.value.trim()
    const line = ref.offset != null ? lineColumnAt(html, ref.offset).line : undefined
    const mk = (severity: ResultItem['severity'], message: string, detail?: string): void => {
      out.push({
        id: uid('r'),
        severity,
        message,
        detail,
        offset: ref.offset,
        length: ref.length,
        path: ref.path,
        line
      })
    }
    const where = `<${ref.tag} ${ref.attr}>`

    if (!value) {
      mk('warning', `Destino vazio em ${where}.`, 'Informe uma URL/arquivo ou remova o atributo.')
      continue
    }
    if (value === '#') {
      mk('warning', `Link "${value}" em ${where} aponta para o topo da página (ou está sem destino).`)
      continue
    }
    if (value.startsWith('#')) {
      const anchor = value.slice(1)
      if (ids.has(anchor) || ids.has(safeDecode(anchor))) {
        mk('ok', `Âncora "${value}" encontrada no documento (${where}).`)
      } else {
        mk(
          'warning',
          `Âncora "${value}" não encontrada no documento (${where}).`,
          'Nenhum elemento com este id/name foi localizado.'
        )
      }
      continue
    }
    if (/^(mailto:|tel:)/i.test(value)) {
      mk('info', `Endereço de contato em ${where}: ${value}`, 'Não verificado.')
      continue
    }
    if (/^javascript:/i.test(value)) {
      mk('info', `Link com JavaScript em ${where}.`, 'Não verificado.')
      continue
    }
    if (/^data:/i.test(value)) {
      mk('info', `URI de dados embutida em ${where}.`, 'Não verificada.')
      continue
    }
    if (/^(https?:)?\/\//i.test(value)) {
      mk('info', `Link externo em ${where}: ${value}`, 'Links externos não são verificados por este relatório.')
      continue
    }
    if (/^[a-z][a-z0-9+.-]*:/i.test(value)) {
      mk('info', `Esquema externo em ${where}: ${value}`, 'Não verificado.')
      continue
    }
    mk(
      'info',
      `Link local em ${where}: ${value}`,
      'Links relativos/locais não são verificados: o PageForge edita páginas isoladas e não gerencia sites ou servidores.'
    )
  }

  // Ordem de severidade: erro (0) → aviso (1) → info (2) → ok (3).
  const order: Record<ResultItem['severity'], number> = { error: 0, warning: 1, info: 2, ok: 3 }
  out.sort((a, b) => order[a.severity] - order[b.severity] || (a.offset ?? 0) - (b.offset ?? 0))
  const count = (sev: ResultItem['severity']): number => out.filter((i) => i.severity === sev).length
  const errors = count('error')
  const warnings = count('warning')
  const infos = count('info')
  const oks = count('ok')
  const truncated = out.length > 400
  const items = out.slice(0, 400)
  if (refs.length === 0) {
    items.push({
      id: uid('r'),
      severity: 'ok',
      message: 'Nenhum link ou referência de arquivo foi encontrado no documento.'
    })
  }
  const parts = [
    `${refs.length} referência${refs.length === 1 ? '' : 's'}`,
    `${oks} ok`,
    `${warnings} aviso${warnings === 1 ? '' : 's'}`,
    `${infos} não verificado${infos === 1 ? '' : 's'}`,
    `${errors} com problema`
  ]
  const summary = `${parts.join(' · ')}${truncated ? ' (exibindo os primeiros 400 resultados)' : ''}. Âncoras internas são conferidas no documento; links relativos/locais e externos são apenas classificados.`
  finish({ kind: 'links', title: 'Verificação de links', summary, items })
  useStore.getState().statusMessage(`Verificação de links: ${parts.join(' · ')}.`)
}
