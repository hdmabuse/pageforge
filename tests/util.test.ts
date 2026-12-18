import { describe, expect, it } from 'vitest'
import {
  attrs,
  basename,
  byteLength,
  dirname,
  escapeAttr,
  escapeHtml,
  estimateDownloadSeconds,
  extractCssUrl,
  formatBytes,
  formatDownloadTime,
  joinPath,
  normalizeHex,
  slugify,
  toInt
} from '../src/renderer/src/lib/util'

describe('util', () => {
  it('escapa HTML e atributos', () => {
    expect(escapeHtml('<a href="x">&\'')).toBe('&lt;a href="x"&gt;&amp;\'')
    expect(escapeAttr('a"b&c')).toBe('a&quot;b&amp;c')
  })

  it('monta atributos ignorando vazios', () => {
    expect(attrs({ href: 'x.html', target: '', disabled: true, hidden: false, title: 'a"b' })).toBe(
      ' href="x.html" disabled title="a&quot;b"'
    )
  })

  it('formata bytes e tempo de download em 56 kbps', () => {
    expect(formatBytes(500)).toBe('500 bytes')
    expect(formatBytes(1536)).toBe('1.5 KB')
    expect(formatBytes(2.5 * 1024 * 1024)).toBe('2.50 MB')
    expect(estimateDownloadSeconds(7000)).toBe(1)
    expect(estimateDownloadSeconds(3500)).toBe(0.5)
    expect(formatDownloadTime(0.02)).toBe('< 1 s')
    expect(formatDownloadTime(2.1)).toBe('3 s')
    expect(formatDownloadTime(75)).toBe('1 min 15 s')
  })

  it('normaliza cores CSS', () => {
    expect(normalizeHex('#abc')).toBe('#aabbcc')
    expect(normalizeHex('#FF8800')).toBe('#ff8800')
    expect(normalizeHex('rgb(255, 136, 0)')).toBe('#ff8800')
    expect(normalizeHex('red')).toBe('#ff0000')
    expect(normalizeHex('transparent')).toBe('')
    expect(normalizeHex('')).toBe('')
  })

  it('extrai URL de background-image', () => {
    expect(extractCssUrl('url("imagens/fundo.jpg")')).toBe('imagens/fundo.jpg')
    expect(extractCssUrl("url('a.png') no-repeat")).toBe('a.png')
    expect(extractCssUrl('none')).toBe('')
  })

  it('utilitários de caminho e texto', () => {
    expect(basename('/a/b/index.html')).toBe('index.html')
    expect(basename('C:\\site\\index.html')).toBe('index.html')
    expect(dirname('/a/b/index.html')).toBe('/a/b')
    expect(joinPath('/site/', '/sub/x.html')).toBe('/site/sub/x.html')
    expect(joinPath('', 'x.html')).toBe('x.html')
    expect(slugify('Configurações Rápidas!')).toBe('configuracoes-rapidas')
    expect(toInt('42', 0)).toBe(42)
    expect(toInt('x', 7)).toBe(7)
    expect(byteLength('ação')).toBe(6) // a(1) + ç(2) + ã(2) + o(1) em UTF-8
  })
})
