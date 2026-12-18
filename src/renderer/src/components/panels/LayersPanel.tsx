import { useMemo } from 'react'
import { ChevronDown, ChevronUp, Eye, EyeOff } from 'lucide-react'
import { activeTabOf, useStore } from '../../store/editorStore'
import {
  applyToElement,
  getElementByPath,
  getStyleObject,
  parseHtmlDocument,
  serializeHtmlDocument,
  setStyleProperty
} from '../../lib/htmlDom'

interface LayerInfo {
  path: number[]
  tag: string
  id: string
  cls: string[]
  zIndex: string
  visible: boolean
  depth: number
  label: string
}

function collectLayers(html: string): LayerInfo[] {
  const layers: LayerInfo[] = []
  try {
    const doc = parseHtmlDocument(html)
    const root = doc.body ?? doc.documentElement
    let counter = 0
    const visit = (parent: Element, basePath: number[], layerDepth: number): void => {
      const children = Array.from(parent.children)
      children.forEach((child, idx) => {
        const path = [...basePath, idx]
        const style = getStyleObject(child)
        const tag = child.tagName.toLowerCase()
        const isLayer = style.position === 'absolute' || style.position === 'fixed'
        let childDepth = layerDepth
        if (isLayer) {
          counter += 1
          const id = child.getAttribute('id') ?? ''
          const cls = (child.getAttribute('class') ?? '').trim().split(/\s+/).filter(Boolean)
          layers.push({
            path,
            tag,
            id,
            cls,
            zIndex: style['z-index'] ?? 'auto',
            visible: style.visibility !== 'hidden',
            depth: layerDepth,
            label: id ? `#${id}` : cls.length ? `.${cls.join('.')}` : `${tag} (Camada ${counter})`
          })
          childDepth = layerDepth + 1
        }
        visit(child, path, childDepth)
      })
    }
    visit(root, [], 0)
  } catch {
    /* HTML inválido: lista vazia */
  }
  return layers
}

export function LayersPanel(): React.JSX.Element {
  const html = useStore((s) => activeTabOf(s)?.html ?? '')
  const pathJson = useStore((s) => JSON.stringify(activeTabOf(s)?.selection?.path ?? null))
  const layers = useMemo(() => collectLayers(html), [html])
  const selectedPath = JSON.parse(pathJson) as number[] | null
  const zNumberOf = (layer: LayerInfo, index: number): number => {
    const parsed = parseInt(layer.zIndex, 10)
    return Number.isFinite(parsed) ? parsed : index + 1
  }
  // Exibe a camada mais ao topo (maior z-index) primeiro, preservando o índice original.
  const orderedLayers = layers
    .map((layer, index) => ({ layer, index }))
    .sort((a, b) => zNumberOf(b.layer, b.index) - zNumberOf(a.layer, a.index) || b.index - a.index)

  const toggleVisibility = (layer: LayerInfo): void => {
    const store = useStore.getState()
    const tab = activeTabOf(store)
    const next = applyToElement(tab.html, layer.path, (el) => {
      // Se não havia visibilidade explícita, grava "visible" para manter as demais camadas inalteradas.
      setStyleProperty(el, 'visibility', layer.visible ? 'hidden' : 'visible')
    })
    if (next !== tab.html) {
      store.setHtml(next, layer.visible ? 'Camada: ocultar' : 'Camada: mostrar', { icon: 'edit' })
      store.statusMessage(`${layer.label}: ${layer.visible ? 'oculta' : 'visível'}.`)
    }
  }

  const changeOrder = (index: number, direction: -1 | 1): void => {
    if (index < 0 || index >= layers.length) return
    const order = layers.map((layer, i) => {
      const parsed = parseInt(layer.zIndex, 10)
      return { i, z: Number.isFinite(parsed) ? parsed : i + 1 }
    })
    order.sort((a, b) => a.z - b.z || a.i - b.i)
    const pos = order.findIndex((o) => o.i === index)
    const swapWith = pos + direction
    if (pos < 0 || swapWith < 0 || swapWith >= order.length) return
    const tmp = order[pos]
    order[pos] = order[swapWith]
    order[swapWith] = tmp
    const newZ = new Map<number, number>()
    order.forEach((o, k) => newZ.set(o.i, k + 1))

    const store = useStore.getState()
    const tab = activeTabOf(store)
    try {
      const doc = parseHtmlDocument(tab.html)
      layers.forEach((layer, i) => {
        const el = getElementByPath(doc, layer.path)
        if (el) setStyleProperty(el, 'z-index', String(newZ.get(i) ?? i + 1))
      })
      const next = serializeHtmlDocument(doc)
      store.setHtml(next, 'Camada: ordem de sobreposição', { icon: 'edit' })
      store.statusMessage(`Camada ${layers[index].label}: ${direction < 0 ? 'enviada para trás' : 'trazida para frente'}.`)
    } catch {
      store.statusMessage('Não foi possível alterar a ordem das camadas.')
    }
  }

  return (
    <div>
      <div className="panel-toolbar">
        <span className="faint" style={{ fontSize: 11 }}>
          Elementos com <code className="mono">position: absolute</code> ou <code className="mono">fixed</code>
        </span>
      </div>
      {layers.length === 0 ? (
        <div className="panel-empty">
          Nenhuma camada (Elemento AP) neste documento.
          <br />
          Use <strong>Inserir › Layout › Camada</strong> para criar um bloco posicionado.
        </div>
      ) : (
        orderedLayers.map(({ layer, index }) => {
          const selected = selectedPath !== null && JSON.stringify(selectedPath) === JSON.stringify(layer.path)
          // Ordem visual: camada mais ao topo (maior z-index) primeiro, como nas versões clássicas.
          return (
            <div
              key={layer.path.join('.')}
              className={`layer-item${selected ? ' selected' : ''}${layer.visible ? '' : ' hidden-layer'}`}
              style={{ marginLeft: Math.min(layer.depth, 4) * 14 }}
              role="button"
              tabIndex={0}
              title={`${layer.label} — z-index: ${layer.zIndex}`}
              onClick={() => useStore.getState().selectElementPath(layer.path, 'panel')}
              onKeyDown={(e) => {
                if (e.key === 'Enter') useStore.getState().selectElementPath(layer.path, 'panel')
              }}
            >
              <button
                type="button"
                className="layer-eye"
                title={layer.visible ? 'Ocultar camada' : 'Mostrar camada'}
                aria-label={layer.visible ? `Ocultar ${layer.label}` : `Mostrar ${layer.label}`}
                onClick={(e) => {
                  e.stopPropagation()
                  toggleVisibility(layer)
                }}
              >
                {layer.visible ? <Eye size={14} /> : <EyeOff size={14} />}
              </button>
              <span className="layer-name">{layer.label}</span>
              <span className="layer-z" title="z-index">
                z: {layer.zIndex}
              </span>
              <button
                type="button"
                className="layer-eye"
                title="Trazer para frente (aumentar z-index)"
                aria-label={`Trazer ${layer.label} para frente`}
                onClick={(e) => {
                  e.stopPropagation()
                  changeOrder(index, 1)
                }}
              >
                <ChevronUp size={14} />
              </button>
              <button
                type="button"
                className="layer-eye"
                title="Enviar para trás (diminuir z-index)"
                aria-label={`Enviar ${layer.label} para trás`}
                onClick={(e) => {
                  e.stopPropagation()
                  changeOrder(index, -1)
                }}
              >
                <ChevronDown size={14} />
              </button>
            </div>
          )
        })
      )}
      <p className="panel-note">
        Clique em uma camada para selecioná-la (o código correspondente é destacado). O olho alterna a visibilidade
        (visibility) e as setas mudam a ordem de sobreposição (z-index).
      </p>
    </div>
  )
}
