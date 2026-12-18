import { describe, expect, it } from 'vitest'
import { checkCompatibility, collectLinks, runSearch, validateHtml } from '../src/renderer/src/lib/reports'

const VALID = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title>Teste</title>
<style>p { color: #333; }</style>
</head>
<body>
<h1>Título</h1>
<p>Um parágrafo com <strong>negrito</strong> e <a href="outra.html">link</a>.</p>
<img src="foto.jpg" alt="Foto">
<ul>
  <li>Item um
  <li>Item dois
</ul>
<br>
<script>if (1 < 2) { var s = "</div>"; }</script>
</body>
</html>`

describe('runSearch', () => {
  it('conta ocorrências e devolve offsets/linhas', () => {
    const html = '<p>casa</p>\n<p>Casa</p>\n<p>casamento</p>'
    const out = runSearch(html, 'casa')
    expect(out.items.length).toBe(3)
    expect(out.summary).toContain('3 ocorrências')
    expect(out.items[0].offset).toBe(3)
    expect(out.items[0].line).toBe(1)
    expect(out.items[1].line).toBe(2)
    expect(out.items[1].offset).toBe(html.indexOf('Casa'))
  })

  it('respeita maiúsculas e expressão regular', () => {
    const html = 'Casa casa'
    expect(runSearch(html, 'Casa', { caseSensitive: true }).items.length).toBe(1)
    expect(runSearch(html, 'casa', { caseSensitive: true }).items.length).toBe(1)
    const out = runSearch('<h1>A</h1><h2>B</h2>', '<h[12]>', { regex: true })
    expect(out.items.length).toBe(2)
  })

  it('informa erro de regex inválida e nenhuma ocorrência', () => {
    expect(runSearch('<p>x</p>', '([', { regex: true }).error).toBeTruthy()
    const none = runSearch('<p>x</p>', 'inexistente')
    expect(none.items.length).toBe(1)
    expect(none.items[0].severity).toBe('ok')
  })

  it('lida com padrões que casam a string vazia sem entrar em laço infinito', () => {
    const out = runSearch('<p>abc</p>', 'x*', { regex: true })
    expect(out.error).toBeUndefined()
    expect(out.items.length).toBeLessThan(50)
  })
})

describe('validateHtml', () => {
  it('aceita HTML válido com tags opcionais omitidas, void e texto bruto', () => {
    const out = validateHtml(VALID)
    expect(out.errors).toBe(0)
    expect(out.warnings).toBe(0)
    expect(out.items.some((i) => i.severity === 'ok')).toBe(true)
  })

  it('acusa tag não fechada', () => {
    const out = validateHtml('<!DOCTYPE html><html><body><div><p>oi</p></body></html>')
    expect(out.errors).toBe(1)
    expect(out.items.some((i) => i.message.includes('<div>') && i.severity === 'error')).toBe(true)
  })

  it('acusa fechamento sem abertura e fechamento cruzado', () => {
    const stray = validateHtml('<!DOCTYPE html><html><body></section></body></html>')
    expect(stray.items.some((i) => i.severity === 'error' && i.message.includes('</section>'))).toBe(true)
    const crossed = validateHtml('<!DOCTYPE html><html><body><div><span>x</div></body></html>')
    expect(crossed.items.some((i) => i.severity === 'error' && i.message.includes('<span>'))).toBe(true)
  })

  it('ignora blocos PHP e conteúdo de script/style', () => {
    const html = '<!DOCTYPE html><html><head><style>.x:before { content: "<div>"; }</style></head><body><?php if ($a) { echo "</p>"; } ?><script>var s = "</span>";</script><p>ok</p></body></html>'
    const out = validateHtml(html)
    expect(out.errors).toBe(0)
    expect(out.warnings).toBe(0)
  })

  it('avisa sobre doctype ausente e comentário não fechado', () => {
    const out = validateHtml('<html><body><p>oi</p><!-- sem fim</body></html>')
    expect(out.items.some((i) => i.severity === 'warning' && i.message.includes('DOCTYPE'))).toBe(true)
    expect(out.items.some((i) => i.severity === 'warning' && i.message.includes('Comentário'))).toBe(true)
  })

  it('avisa sobre fechamento de elemento void', () => {
    const out = validateHtml('<!DOCTYPE html><html><body><p>a<br></br>b</p></body></html>')
    expect(out.items.some((i) => i.severity === 'warning' && i.message.includes('</br>'))).toBe(true)
  })
})

describe('collectLinks', () => {
  it('coleta href e src dos elementos relevantes', () => {
    const html = '<!DOCTYPE html><html><head><link rel="stylesheet" href="estilo.css"></head><body><a href="pagina.html">x</a><img src="foto.jpg"><script src="app.js"></script><script>var x=1;</script><iframe src="quadro.html"></iframe><input type="text" src="ignorar.png"></body></html>'
    const links = collectLinks(html)
    const pairs = links.map((l) => `${l.tag}:${l.attr}=${l.value}`)
    expect(pairs).toEqual([
      'link:href=estilo.css',
      'a:href=pagina.html',
      'img:src=foto.jpg',
      'script:src=app.js',
      'iframe:src=quadro.html'
    ])
    expect(links.find((l) => l.tag === 'a')?.offset).toBe(html.indexOf('<a '))
  })
})

describe('checkCompatibility', () => {
  it('não gera avisos em documento moderno e limpo', () => {
    const html = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>x</title></head><body><p>ok</p><img src="a.jpg" alt="A"></body></html>'
    const out = checkCompatibility(html)
    expect(out.warnings).toBe(0)
  })

  it('detecta tags/atributos obsoletos, imagens sem alt e recursos antigos', () => {
    const html = '<html><head></head><body bgcolor="#fff"><center><font face="Arial" color="red">Oi</font></center><img src="x.jpg"><table cellpadding="2" align="center"><tr><td>a</td></tr></table></body></html>'
    const out = checkCompatibility(html)
    const msgs = out.items.map((i) => i.message).join('\n')
    expect(msgs).toContain('DOCTYPE')
    expect(msgs).toContain('<font>')
    expect(msgs).toContain('<center>')
    expect(msgs).toContain('bgcolor')
    expect(msgs).toContain('cellpadding')
    expect(msgs).toContain('sem atributo alt')
    expect(msgs).toContain('charset')
  })

  it('detecta recursos CSS modernos e HTML5 sem duplicar avisos', () => {
    const html = '<!DOCTYPE html><html><head><meta charset="utf-8"><style>.a { display: flex; color: rgba(0,0,0,.5); }</style></head><body><section>a</section><section>b</section><script>const x = () => 1;</script></body></html>'
    const out = checkCompatibility(html)
    const msgs = out.items.map((i) => i.message)
    expect(msgs.some((m) => m.includes('display: flex/grid'))).toBe(true)
    expect(msgs.some((m) => m.includes('rgba'))).toBe(true)
    expect(msgs.filter((m) => m.includes('<section>')).length).toBe(1)
    expect(msgs.some((m) => m.includes('const/let'))).toBe(true)
  })
})
