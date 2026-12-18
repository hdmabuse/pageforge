import { useMemo } from 'react'
import { Frame } from 'lucide-react'
import { activeTabOf, useStore } from '../../store/editorStore'
import { getElementByPath, getElementPath, parseHtmlDocument, setAttr } from '../../lib/htmlDom'
import { DraftInput, SelectInput } from '../controls'

interface FrameNode {
  kind: 'frame' | 'iframe'
  path: number[]
  name: string
  src: string
  title: string
}

interface FramesetInfo {
  rows: string
  cols: string
  frameborder: string
  border: string
  frames: FrameNode[]
}

interface FramesData {
  frameset: FramesetInfo | null
  iframes: FrameNode[]
}

function readFramesData(html: string): FramesData {
  const empty: FramesData = { frameset: null, iframes: [] }
  try {
    const doc = parseHtmlDocument(html)
    const root = doc.body ?? doc.documentElement
    const rootTag = root.tagName.toLowerCase()
    const result: FramesData = { frameset: null, iframes: [] }

    if (rootTag === 'frameset') {
      const frames: FrameNode[] = Array.from(root.querySelectorAll('frame')).map((f) => ({
        kind: 'frame',
        path: getElementPath(f, doc) ?? [],
        name: f.getAttribute('name') ?? '',
        src: f.getAttribute('src') ?? '',
        title: f.getAttribute('title') ?? ''
      }))
      result.frameset = {
        rows: root.getAttribute('rows') ?? '',
        cols: root.getAttribute('cols') ?? '',
        frameborder: root.getAttribute('frameborder') ?? '',
        border: root.getAttribute('border') ?? '',
        frames
      }
    }

    result.iframes = Array.from(doc.querySelectorAll('iframe')).map((f) => ({
      kind: 'iframe',
      path: getElementPath(f, doc) ?? [],
      name: f.getAttribute('name') ?? '',
      src: f.getAttribute('src') ?? '',
      title: f.getAttribute('title') ?? ''
    }))

    return result
  } catch {
    return empty
  }
}

function framesetSummary(fs: FramesetInfo): string {
  const parts: string[] = []
  if (fs.cols) parts.push(`cols="${fs.cols}"`)
  if (fs.rows) parts.push(`rows="${fs.rows}"`)
  return parts.join(' ') || 'frameset'
}

export function FramesPanel(): React.JSX.Element {
  const html = useStore((s) => activeTabOf(s)?.html ?? '')
  const sel = useStore((s) => activeTabOf(s)?.selection ?? null)
  const data = useMemo(() => readFramesData(html), [html])

  const parsed = useMemo(() => {
    try {
      return parseHtmlDocument(html)
    } catch {
      return null
    }
  }, [html])

  const selectedEl = useMemo(() => {
    if (!parsed || !sel || sel.path === null) return null
    try {
      return getElementByPath(parsed, sel.path)
    } catch {
      return null
    }
  }, [parsed, sel])

  const selectedKey = sel?.path ? sel.path.join('.') : 'null'
  const tag = sel?.tag ?? ''
  const isFrameProps = ['frame', 'iframe', 'frameset'].includes(tag) && sel?.path !== null && selectedEl

  const select = (path: number[]): void => {
    useStore.getState().selectElementPath(path, 'panel')
  }

  const applyAttr = (name: string, value: string, label: string, key?: string): void => {
    useStore.getState().applyToSelected(
      (node) => setAttr(node, name, value.trim() === '' ? null : value.trim()),
      label,
      { coalesceKey: key }
    )
  }

  const attrs = useMemo(() => {
    const out: Record<string, string> = {}
    if (selectedEl) {
      for (const attr of Array.from(selectedEl.attributes)) out[attr.name.toLowerCase()] = attr.value
    }
    return out
  }, [selectedEl])

  const totalNodes = (data.frameset?.frames.length ?? 0) + data.iframes.length

  const renderNode = (node: FrameNode, index: number, depth: number): React.JSX.Element => {
    const selected = sel?.path !== null && sel?.path !== undefined && JSON.stringify(sel.path) === JSON.stringify(node.path)
    return (
      <button
        key={`${node.kind}-${node.path.join('.')}-${index}`}
        type="button"
        className={`frame-node${selected ? ' selected' : ''}`}
        style={{ paddingLeft: 6 + depth * 16 }}
        title={`${node.src || '(sem src)'}${node.name ? ` — name="${node.name}"` : ''}`}
        onClick={() => select(node.path)}
      >
        <span className="frame-kind">{node.kind === 'frame' ? '<frame>' : '<iframe>'}</span>
        <span className="frame-name">{node.name || '(sem nome)'}</span>
        <span className="frame-src">{node.src || '—'}</span>
      </button>
    )
  }

  return (
    <div>
      {totalNodes === 0 && (
        <div className="panel-empty">
          Nenhum quadro neste documento.
          <br />
          Use <strong>Inserir › HTML › Frames</strong> para criar uma página com quadros (frameset) ou{' '}
          <strong>Inserir › Mídia › Iframe</strong> para inserir um quadro embutido.
        </div>
      )}

      {data.frameset && (
        <>
          <div className="hist-section-title" style={{ marginTop: 0 }}>
            Frameset
          </div>
          <div className="frames-tree">
            <button
              type="button"
              className={`frame-node${tag === 'frameset' ? ' selected' : ''}`}
              title="Selecionar o frameset (documento de quadros)"
              onClick={() => select([])}
            >
              <Frame size={13} style={{ color: 'var(--accent-strong)', flex: '0 0 13px' }} />
              <span className="frame-name">{framesetSummary(data.frameset)}</span>
              <span className="frame-src">{data.frameset.frames.length} quadro(s)</span>
            </button>
            {data.frameset.frames.map((node, i) => renderNode(node, i, 1))}
          </div>
        </>
      )}

      {data.iframes.length > 0 && (
        <>
          <div className="hist-section-title">Iframes ({data.iframes.length})</div>
          <div className="frames-tree">
            {data.iframes.map((node, i) => renderNode(node, i, 0))}
          </div>
        </>
      )}

      {isFrameProps && (
        <div className="frame-props" key={selectedKey + tag}>
          <div className="field full">
            <label>Origem (src)</label>
            <DraftInput
              value={attrs.src ?? ''}
              placeholder={tag === 'iframe' ? 'https://... ou pagina.html' : 'pagina.html'}
              onCommit={(v) => applyAttr('src', v, 'Quadros: src', 'frames:src')}
            />
          </div>
          {tag !== 'frameset' && (
            <>
              <div className="field">
                <label>Nome (name)</label>
                <DraftInput
                  value={attrs.name ?? ''}
                  placeholder="nomeDoQuadro"
                  onCommit={(v) => applyAttr('name', v, 'Quadros: name', 'frames:name')}
                />
              </div>
              <div className="field">
                <label>Título (title)</label>
                <DraftInput
                  value={attrs.title ?? ''}
                  onCommit={(v) => applyAttr('title', v, 'Quadros: title', 'frames:title')}
                />
              </div>
            </>
          )}
          {tag === 'frame' && (
            <div className="field">
              <label>Rolagem</label>
              <SelectInput
                value={attrs.scrolling ?? 'auto'}
                ariaLabel="Rolagem do quadro"
                options={[
                  ['auto', 'Automática'],
                  ['yes', 'Sim'],
                  ['no', 'Não']
                ]}
                onCommit={(v) => applyAttr('scrolling', v, 'Quadros: scrolling', 'frames:scrolling')}
              />
            </div>
          )}
          {tag === 'iframe' && (
            <>
              <div className="field">
                <label>Largura</label>
                <DraftInput
                  value={attrs.width ?? ''}
                  inputMode="numeric"
                  placeholder="560"
                  onCommit={(v) => applyAttr('width', v, 'Quadros: largura', 'frames:width')}
                />
              </div>
              <div className="field">
                <label>Altura</label>
                <DraftInput
                  value={attrs.height ?? ''}
                  inputMode="numeric"
                  placeholder="315"
                  onCommit={(v) => applyAttr('height', v, 'Quadros: altura', 'frames:height')}
                />
              </div>
              <div className="field full">
                <label className="check-row" style={{ minHeight: 24 }}>
                  <input
                    type="checkbox"
                    checked={selectedEl?.hasAttribute('allowfullscreen') ?? false}
                    onChange={(e) =>
                      useStore
                        .getState()
                        .applyToSelected((node) => node.toggleAttribute('allowfullscreen', e.target.checked), 'Quadros: tela cheia')
                    }
                  />
                  Permitir tela cheia (allowfullscreen)
                </label>
              </div>
            </>
          )}
          {tag === 'frameset' && (
            <>
              <div className="field">
                <label>Colunas (cols)</label>
                <DraftInput
                  value={attrs.cols ?? ''}
                  placeholder="150,50%"
                  onCommit={(v) => applyAttr('cols', v, 'Frameset: cols', 'frames:cols')}
                />
              </div>
              <div className="field">
                <label>Linhas (rows)</label>
                <DraftInput
                  value={attrs.rows ?? ''}
                  placeholder="50%,50%"
                  onCommit={(v) => applyAttr('rows', v, 'Frameset: rows', 'frames:rows')}
                />
              </div>
              <div className="field">
                <label>Bordas</label>
                <SelectInput
                  value={attrs.frameborder ?? '1'}
                  ariaLabel="Bordas do frameset"
                  options={[
                    ['1', 'Sim'],
                    ['0', 'Não']
                  ]}
                  onCommit={(v) => applyAttr('frameborder', v, 'Frameset: frameborder', 'frames:frameborder')}
                />
              </div>
            </>
          )}
        </div>
      )}

      <p className="panel-note">
        O painel mostra a estrutura de páginas divididas em quadros (&lt;frameset&gt;/&lt;frame&gt;) e quadros
        embutidos (&lt;iframe&gt;). Clique em um quadro para selecioná-lo e editar suas propriedades; o código
        correspondente é destacado no editor. Em documentos com frameset, o modo Design fica desativado.
      </p>
    </div>
  )
}
