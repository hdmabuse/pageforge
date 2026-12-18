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

/** Resolve um caminho relativo (ou iniciado por /) em relação à pasta do documento dentro da pasta do site. */
function resolveSitePath(docDirRel: string, clean: string): string | null {
  const parts = clean.startsWith('/') ? [] : docDirRel.split('/').filter(Boolean)
  for (const seg of clean.replace(/^\/+/, '').split('/')) {
    if (!seg || seg === '.') continue
    if (seg === '..') {
      if (parts.length === 0) return null
      parts.pop()
    } else {
      parts.push(seg)
    }
  }
  return parts.join('/')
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

let linkRunId = 0

export async function runLinksReport(): Promise<void> {
  const runId = ++linkRunId
  const st0 = useStore.getState()
  const tab = activeTabOf(st0)
  const html = tab.html
  finish({
    kind: 'links',
    title: 'Verificação de links',
    summary: st0.siteFolder ? 'Verificando links…' : 'Analisando links…',
    items: []
  })

  const refs = collectLinks(html)
  const ids = new Set<string>()
  const idRe = /\s(?:id|name)\s*=\s*["']([^"']+)["']/gi
  let im: RegExpExecArray | null
  while ((im = idRe.exec(html)) !== null) ids.add(im[1])

  const siteFolder = st0.siteFolder
  const bridge = typeof window !== 'undefined' ? window.pageforge : null
  let docDirRel = ''
  if (siteFolder && tab.filePath) {
    const norm = (p: string): string => p.replace(/\\/g, '/').replace(/\/+$/, '')
    const sf = norm(siteFolder)
    const fp = norm(tab.filePath)
    if (fp.toLowerCase().startsWith(`${sf.toLowerCase()}/`)) {
      const rel = fp.slice(sf.length + 1)
      const idx = rel.lastIndexOf('/')
      docDirRel = idx >= 0 ? rel.slice(0, idx) : ''
    }
  }
  const canCheckLocal = !!(siteFolder && tab.filePath && bridge)

  const out: ResultItem[] = []
  const pending: Array<{ item: ResultItem; target: string }> = []

  for (const ref of refs) {
    const value = ref.value.trim()
    const line = ref.offset != null ? lineColumnAt(html, ref.offset).line : undefined
    const mk = (severity: ResultItem['severity'], message: string, detail?: string): ResultItem => {
      const it: ResultItem = {
        id: uid('r'),
        severity,
        message,
        detail,
        offset: ref.offset,
        length: ref.length,
        path: ref.path,
        line
      }
      out.push(it)
      return it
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

    // Link local (relativo ou a partir da raiz do site).
    if (!canCheckLocal || !bridge) {
      mk(
        'info',
        `Link local em ${where}: ${value}`,
        'Para verificar links locais, salve o documento e escolha a pasta do site (Site › Abrir pasta do site…).'
      )
      continue
    }
    const clean = value.split('#')[0].split('?')[0]
    if (!clean) {
      mk('info', `Link local em ${where}: ${value}`, 'Não verificado.')
      continue
    }
    const target = resolveSitePath(docDirRel, safeDecode(clean))
    if (target === null) {
      mk('warning', `Link local em ${where} aponta para fora da pasta do site: ${value}`)
      continue
    }
    const it = mk('info', `Link local em ${where}: ${value}`, `Verificando ${target}…`)
    pending.push({ item: it, target })
  }

  if (pending.length > 0 && bridge && siteFolder) {
    const targets = Array.from(new Set(pending.map((p) => p.target)))
    let checkResult: Record<string, boolean> = {}
    try {
      checkResult = await bridge.checkLocalLinks(siteFolder, targets)
    } catch {
      checkResult = {}
    }
    if (runId !== linkRunId) return
    for (const p of pending) {
      const exists = !!checkResult[p.target]
      const label = p.item.message.replace(/^Link local em /, '')
      if (exists) {
        p.item.severity = 'ok'
        p.item.message = `Arquivo local encontrado: ${label}`
        p.item.detail = `Caminho na pasta do site: ${p.target}`
      } else {
        p.item.severity = 'error'
        p.item.message = `Arquivo não encontrado: ${label}`
        p.item.detail = `Procurado em: ${p.target || '(raiz da pasta do site)'}`
      }
    }
  }

  const rank: Record<ResultItem['severity'], number> = { error: 0, warning: 1, info: 2, ok: 3 }
  out.sort((a, b) => rank[a.severity] - rank[b.severity] || (a.offset ?? 0) - (b.offset ?? 0))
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
    `${errors} com problema`,
    `${warnings} aviso${warnings === 1 ? '' : 's'}`,
    `${infos} não verificado${infos === 1 ? '' : 's'}`
  ]
  const summary = `${parts.join(' · ')}${truncated ? ' (exibindo os primeiros 400 resultados)' : ''}${
    canCheckLocal ? '' : ' — escolha a pasta do site e salve o documento para verificar arquivos locais'
  }.`
  finish({ kind: 'links', title: 'Verificação de links', summary, items })
  useStore.getState().statusMessage(`Verificação de links: ${summary}`)
}
