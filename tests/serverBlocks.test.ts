import { describe, expect, it } from 'vitest'
import { decodeServerBlocks, encodeServerBlocks, hasServerBlocks } from '../src/renderer/src/lib/serverBlocks'

describe('serverBlocks', () => {
  it('preserva blocos PHP no corpo (round-trip)', () => {
    const html = '<!DOCTYPE html><html><body><h1>Oi</h1><?php echo "Olá"; ?><p>x</p></body></html>'
    const encoded = encodeServerBlocks(html)
    expect(encoded).not.toContain('<?php')
    expect(encoded).toMatch(/<!--dwphp:[A-Za-z0-9+/=]+-->/)
    expect(decodeServerBlocks(encoded)).toBe(html)
  })

  it('não altera PHP dentro de atributos', () => {
    const html = '<a href="<?php echo $url; ?>" title="<?= $t ?>">link</a>'
    const encoded = encodeServerBlocks(html)
    expect(encoded).toBe(html)
  })

  it('preserva blocos dentro de <script> e comparações com <', () => {
    const html = '<script>var x = <?php echo 1; ?>; if (a < b) { alert("ok"); }</script><p>fim</p>'
    const encoded = encodeServerBlocks(html)
    expect(encoded).not.toContain('<?php')
    expect(encoded).toContain('if (a < b)')
    expect(decodeServerBlocks(encoded)).toBe(html)
  })

  it('trata short echo tags e múltiplos blocos', () => {
    const html = '<p><?= $nome ?></p>\n<?php do { ?>\n<p>item</p>\n<?php } while ($ok); ?>'
    const encoded = encodeServerBlocks(html)
    expect(encoded.match(/<!--dwphp:/g)?.length).toBe(3)
    expect(decodeServerBlocks(encoded)).toBe(html)
  })

  it('é idempotente em HTML sem blocos de servidor', () => {
    const html = '<!doctype html><html><head><style>.a > .b { color: red }</style></head><body><p>a < b & c</p><!-- comentário --></body></html>'
    expect(encodeServerBlocks(html)).toBe(html)
    expect(decodeServerBlocks(html)).toBe(html)
    expect(hasServerBlocks(html)).toBe(false)
  })

  it('preserva acentuação (UTF-8) nos blocos codificados', () => {
    const html = '<?php echo "Ação — coração ✓"; ?>'
    const encoded = encodeServerBlocks(html)
    expect(decodeServerBlocks(encoded)).toBe(html)
    expect(hasServerBlocks(html)).toBe(true)
  })
})
