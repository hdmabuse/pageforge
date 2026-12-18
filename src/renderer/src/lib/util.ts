export function escapeHtml(text: string): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

export function escapeAttr(text: string): string {
  return escapeHtml(text).replace(/"/g, '&quot;')
}

/** Monta uma string de atributos a partir de um objeto, ignorando valores vazios. */
export function attrs(values: Record<string, string | number | boolean | null | undefined>): string {
  let out = ''
  for (const [name, raw] of Object.entries(values)) {
    if (raw === undefined || raw === null || raw === '' || raw === false) continue
    if (raw === true) out += ` ${name}`
    else out += ` ${name}="${escapeAttr(String(raw))}"`
  }
  return out
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 KB'
  if (bytes < 1024) return `${bytes} bytes`
  const kb = bytes / 1024
  if (kb < 1024) return `${kb.toFixed(kb < 10 ? 1 : 0)} KB`
  return `${(kb / 1024).toFixed(2)} MB`
}

/** Tempo estimado de download em conexão discada de 56 kbps (56.000 bits/s = 7.000 bytes/s). */
export function estimateDownloadSeconds(bytes: number, kbps = 56): number {
  const bytesPerSecond = (kbps * 1000) / 8
  return bytes / bytesPerSecond
}

export function formatDownloadTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0.05) return '< 1 s'
  if (seconds < 60) return `${Math.ceil(seconds)} s`
  const min = Math.floor(seconds / 60)
  const sec = Math.round(seconds % 60)
  return `${min} min ${sec} s`
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

export function toInt(value: unknown, fallback: number): number {
  const n = typeof value === 'number' ? value : parseInt(String(value ?? ''), 10)
  return Number.isFinite(n) ? n : fallback
}

export function basename(filePath: string): string {
  const parts = filePath.split(/[\\/]/)
  return parts[parts.length - 1] || filePath
}

export function dirname(filePath: string): string {
  const normalized = filePath.replace(/\\/g, '/')
  const idx = normalized.lastIndexOf('/')
  return idx <= 0 ? normalized.slice(0, idx + 1) : normalized.slice(0, idx)
}

export function joinPath(base: string, name: string): string {
  if (!base) return name
  return base.replace(/[\\/]+$/, '') + '/' + name.replace(/^[\\/]+/, '')
}

export function isValidCssSelector(selector: string): boolean {
  try {
    if (!selector.trim()) return false
    // document.querySelector exige um documento; createDocumentFragment não suporta,
    // então usamos um elemento destacado do DOM.
    const host = document.createElement('div')
    host.querySelector(selector)
    return true
  } catch {
    return false
  }
}

export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

const NAMED_COLORS: Record<string, string> = {
  black: '#000000',
  white: '#ffffff',
  red: '#ff0000',
  green: '#008000',
  blue: '#0000ff',
  yellow: '#ffff00',
  gray: '#808080',
  grey: '#808080',
  orange: '#ffa500',
  purple: '#800080',
  navy: '#000080',
  teal: '#008080',
  maroon: '#800000',
  lime: '#00ff00',
  aqua: '#00ffff',
  cyan: '#00ffff',
  fuchsia: '#ff00ff',
  magenta: '#ff00ff',
  silver: '#c0c0c0',
  olive: '#808000'
}

/** Converte uma cor CSS (#rgb, #rrggbb, rgb()/rgba() ou nome comum) para #rrggbb. */
export function normalizeHex(value: string | undefined | null): string {
  const v = (value ?? '').trim().toLowerCase()
  if (/^#[0-9a-f]{6}$/.test(v)) return v
  if (/^#[0-9a-f]{3}$/.test(v)) {
    return '#' + v.slice(1).split('').map((c) => c + c).join('')
  }
  const m = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/.exec(v)
  if (m) {
    const h = (n: string): string => Math.max(0, Math.min(255, parseInt(n, 10))).toString(16).padStart(2, '0')
    return `#${h(m[1])}${h(m[2])}${h(m[3])}`
  }
  if (v in NAMED_COLORS) return NAMED_COLORS[v]
  return ''
}

export function colorToHex(value: string | undefined | null, fallback = '#000000'): string {
  return normalizeHex(value) || fallback
}

/** Extrai a URL de um valor CSS background-image: url("..."). */
export function extractCssUrl(value: string | undefined | null): string {
  const m = /url\(\s*(['"]?)(.*?)\1\s*\)/i.exec(value ?? '')
  return m ? m[2] : ''
}

let idCounter = 0
export function uid(prefix = 'id'): string {
  idCounter += 1
  return `${prefix}_${Date.now().toString(36)}_${idCounter.toString(36)}`
}

/** Mede o tamanho em bytes UTF-8 de um texto. */
export function byteLength(text: string): number {
  return new TextEncoder().encode(text).length
}
