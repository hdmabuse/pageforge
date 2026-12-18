import { useMemo } from 'react'
import { activeTabOf, useStore } from '../store/editorStore'
import { p5SelectionAtPath } from '../lib/sourceMap'
import {
  byteLength,
  estimateDownloadSeconds,
  formatBytes,
  formatDownloadTime
} from '../lib/util'

interface Crumb {
  tag: string
  path: number[]
}

export function TagBar(): React.JSX.Element {
  const html = useStore((s) => activeTabOf(s)?.html ?? '')
  const pathJson = useStore((s) => JSON.stringify(activeTabOf(s)?.selection?.path ?? null))
  const selectElementPath = useStore((s) => s.selectElementPath)

  const chain = useMemo<Crumb[]>(() => {
    const crumbs: Crumb[] = [{ tag: 'body', path: [] }]
    const path = JSON.parse(pathJson) as number[] | null
    if (!path || path.length === 0) return crumbs
    for (let i = 0; i < path.length; i++) {
      const prefix = path.slice(0, i + 1)
      const snap = p5SelectionAtPath(html, prefix)
      if (!snap) break
      crumbs.push({ tag: snap.tag, path: prefix })
    }
    return crumbs
  }, [html, pathJson])

  const currentPath = pathJson
  const bytes = useMemo(() => byteLength(html), [html])
  const download = formatDownloadTime(estimateDownloadSeconds(bytes))

  return (
    <div className="tagbar" aria-label="Seletor de tags e status do documento">
      <div className="tag-path">
        {chain.map((crumb, index) => {
          const isCurrent = JSON.stringify(crumb.path) === currentPath
          return (
            <span key={crumb.path.join('.') || 'root'} style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
              {index > 0 && <span className="tag-sep">›</span>}
              <button
                type="button"
                className={`tag-chip${isCurrent ? ' current' : ''}`}
                title={`Selecionar <${crumb.tag}> inteiro`}
                onClick={() => selectElementPath(crumb.path, 'panel')}
              >
                &lt;{crumb.tag}&gt;
              </button>
            </span>
          )
        })}
      </div>
      <div className="page-stats" title="Tamanho do documento e tempo estimado de download em conexão discada de 56 kbps">
        <span>
          Tamanho: <b>{formatBytes(bytes)}</b>
        </span>
        <span>
          Download (56 kbps): <b>{download}</b>
        </span>
      </div>
    </div>
  )
}
