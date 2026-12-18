import { useMemo, useState } from 'react'
import { Map as MapIcon, Plus, Trash2, X } from 'lucide-react'
import { activeTabOf, useStore } from '../store/editorStore'
import { applyToElement, getElementByPath, parseHtmlDocument, serializeHtmlDocument } from '../lib/htmlDom'

interface Props {
  /** Path do elemento <img> selecionado. */
  imagePath: number[]
  /** Nome do mapa (sem '#'). Se vazio, será sugerido map + id. */
  mapName: string
  onClose: () => void
}

interface AreaInfo {
  shape: string
  coords: string
  href: string
  alt: string
  target: string
}

const SHAPE_HINTS: Record<string, string> = {
  rect: 'x1,y1,x2,y2 — ex.: 0,0,100,80',
  circle: 'x,y,raio — ex.: 60,50,40',
  poly: 'x1,y1,x2,y2,x3,y3,… — ex.: 0,0,100,0,50,80',
  default: 'Sem coordenadas (área restante da imagem)'
}

export function ImageMapDialog({ imagePath, mapName, onClose }: Props): React.JSX.Element {
  const html = useStore((s) => activeTabOf(s)?.html ?? '')
  const parsed = useMemo(() => {
    try {
      return parseHtmlDocument(html)
    } catch {
      return null
    }
  }, [html])

  const img = parsed ? (getElementByPath(parsed, imagePath) as HTMLImageElement | null) : null
  const resolvedName = useMemo(() => {
    if (mapName) return mapName
    const id = img?.getAttribute('id') || 'imagem'
    return `${id}Map`
  }, [mapName, img])

  const areas = useMemo<AreaInfo[]>(() => {
    if (!parsed) return []
    const map = Array.from(parsed.querySelectorAll('map')).find(
      (m) => (m.getAttribute('name') ?? '').toLowerCase() === resolvedName.toLowerCase()
    )
    if (!map) return []
    return Array.from(map.querySelectorAll('area')).map((a) => ({
      shape: a.getAttribute('shape') ?? 'rect',
      coords: a.getAttribute('coords') ?? '',
      href: a.getAttribute('href') ?? '',
      alt: a.getAttribute('alt') ?? '',
      target: a.getAttribute('target') ?? ''
    }))
  }, [parsed, resolvedName])

  const [shape, setShape] = useState('rect')
  const [coords, setCoords] = useState('')
  const [href, setHref] = useState('https://')
  const [alt, setAlt] = useState('')
  const [target, setTarget] = useState('')
  const [error, setError] = useState('')

  const addArea = (): void => {
    if (shape !== 'default' && !coords.trim()) {
      setError('Informe as coordenadas da área.')
      return
    }
    if (shape !== 'default') {
      const parts = coords.split(',').map((p) => p.trim())
      const valid = parts.length >= (shape === 'circle' ? 3 : shape === 'rect' ? 4 : 6) && parts.every((p) => /^-?\d+$/.test(p))
      if (!valid) {
        setError('Coordenadas inválidas. Use números separados por vírgula, conforme o formato indicado.')
        return
      }
    }
    setError('')
    const cleanHref = href.trim() === 'https://' ? '' : href.trim()
    const area: AreaInfo = { shape, coords: shape === 'default' ? '' : coords.trim(), href: cleanHref, alt: alt.trim(), target }
    const state = useStore.getState()
    const tab = activeTabOf(state)
    const doc = parseHtmlDocument(tab.html)
    let map = Array.from(doc.querySelectorAll('map')).find(
      (m) => (m.getAttribute('name') ?? '').toLowerCase() === resolvedName.toLowerCase()
    )
    if (!map) {
      map = doc.createElement('map')
      map.setAttribute('name', resolvedName)
      ;(doc.body ?? doc.documentElement).appendChild(map)
    }
    const areaEl = doc.createElement('area')
    areaEl.setAttribute('shape', area.shape)
    if (area.coords) areaEl.setAttribute('coords', area.coords)
    if (area.href) areaEl.setAttribute('href', area.href)
    if (area.alt) areaEl.setAttribute('alt', area.alt)
    if (area.target) areaEl.setAttribute('target', area.target)
    map.appendChild(areaEl)
    const targetImg = getElementByPath(doc, imagePath)
    if (targetImg) targetImg.setAttribute('usemap', `#${resolvedName}`)
    state.setHtml(serializeHtmlDocument(doc), 'Mapa de imagem: adicionar área', { icon: 'edit' })
    state.statusMessage(`Área (${area.shape}) adicionada ao mapa "${resolvedName}".`)
    setCoords('')
    setAlt('')
  }

  const removeArea = (index: number): void => {
    const state = useStore.getState()
    const tab = activeTabOf(state)
    const next = applyToElement(tab.html, imagePath, (imgEl) => {
      const doc = imgEl.ownerDocument
      const map = Array.from(doc.querySelectorAll('map')).find(
        (m) => (m.getAttribute('name') ?? '').toLowerCase() === resolvedName.toLowerCase()
      )
      if (!map) return
      const list = Array.from(map.querySelectorAll('area'))
      list[index]?.remove()
      if (map.querySelectorAll('area').length === 0) map.remove()
    })
    if (next !== tab.html) {
      state.setHtml(next, 'Mapa de imagem: remover área', { icon: 'edit' })
      state.statusMessage('Área removida do mapa de imagem.')
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal wide" role="dialog" aria-label="Mapa de imagem">
        <div className="modal-head">
          <div className="modal-icon">
            <MapIcon size={16} />
          </div>
          <div>
            <h3 className="modal-title">Mapa de imagem</h3>
            <p className="modal-desc">
              Mapa <code className="mono">#{resolvedName}</code> — crie áreas clicáveis (hotspots) sobre a imagem
              selecionada. As coordenadas são em pixels, relativas ao canto superior esquerdo da imagem.
            </p>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Fechar">
            <X size={16} />
          </button>
        </div>
        <div className="modal-body">
          <div className="field-label" style={{ marginBottom: 6 }}>
            Áreas existentes ({areas.length})
          </div>
          {areas.length === 0 ? (
            <div className="panel-empty" style={{ padding: '8px 6px' }}>
              Nenhuma área criada ainda. A imagem ainda não possui mapa de imagem
              {img?.getAttribute('usemap') ? '' : ' (o atributo usemap será definido ao adicionar a primeira área)'}.
            </div>
          ) : (
            <div className="area-list">
              {areas.map((area, index) => (
                <div className="area-item" key={index}>
                  <span className="tag-pill accent">{area.shape}</span>
                  <span className="area-coords" title={area.coords}>
                    {area.coords || '(sem coordenadas)'}
                  </span>
                  <span className="area-coords" title={area.href}>
                    {area.href || '(sem link)'}
                  </span>
                  <button
                    type="button"
                    className="btn sm icon ghost"
                    title="Remover área"
                    onClick={() => removeArea(index)}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="form-grid" style={{ marginTop: 10 }}>
            <div className="field">
              <label>Forma</label>
              <select className="input" value={shape} onChange={(e) => setShape(e.target.value)}>
                <option value="rect">Retângulo (rect)</option>
                <option value="circle">Círculo (circle)</option>
                <option value="poly">Polígono (poly)</option>
                <option value="default">Área padrão (default)</option>
              </select>
            </div>
            <div className="field">
              <label>Coordenadas</label>
              <input
                className="input mono"
                value={coords}
                disabled={shape === 'default'}
                placeholder={SHAPE_HINTS[shape]}
                onChange={(e) => setCoords(e.target.value)}
              />
              <span className="hint">{SHAPE_HINTS[shape]}</span>
            </div>
            <div className="field">
              <label>Link (href)</label>
              <input className="input" value={href} placeholder="https://..." onChange={(e) => setHref(e.target.value)} />
            </div>
            <div className="field">
              <label>Janela de destino</label>
              <select className="input" value={target} onChange={(e) => setTarget(e.target.value)}>
                <option value="">Mesma janela</option>
                <option value="_blank">Nova janela (_blank)</option>
                <option value="_self">Mesma janela (_self)</option>
                <option value="_parent">Quadro pai (_parent)</option>
                <option value="_top">Janela inteira (_top)</option>
              </select>
            </div>
            <div className="field full">
              <label>Texto alternativo (alt)</label>
              <input className="input" value={alt} placeholder="Descrição da área clicável" onChange={(e) => setAlt(e.target.value)} />
            </div>
          </div>
          {error && (
            <div style={{ color: 'var(--red)', fontSize: 11.5, marginTop: 8 }} role="alert">
              {error}
            </div>
          )}
        </div>
        <div className="modal-foot">
          <span className="foot-note">As áreas são gravadas em um elemento &lt;map&gt; no corpo do documento.</span>
          <button type="button" className="btn" onClick={onClose}>
            Fechar
          </button>
          <button type="button" className="btn primary" onClick={addArea}>
            <Plus size={14} /> Adicionar área
          </button>
        </div>
      </div>
    </div>
  )
}
