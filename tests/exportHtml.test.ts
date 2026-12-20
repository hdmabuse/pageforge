// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { buildSingleFileHtml, SINGLE_FILE_CSS } from '../src/renderer/src/lib/exportHtml'

const PNG_DATA = 'data:image/png;base64,iVBORw0KGgo='
const JPEG_DATA = 'data:image/jpeg;base64,AAAA'

const RICH_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Meu   Artigo</title>
<link rel="stylesheet" href="externo.css">
<style>.a{color:red}</style>
<script>alert('head')</script>
</head>
<body class="tema" style="color:red" onclick="x()">
<!-- comentário que deve sumir -->
<article id="post" class="card" data-x="1" style="margin:0" onclick="y()">
  <h1 class="titulo">Olá</h1>
  <p>Texto com <a href="https://exemplo.com" target="_blank" rel="noopener" onclick="x()">link</a> e <a href="javascript:alert(1)">ruim</a>.</p>
  <img src="foto.png" alt="Foto" class="f" width="100" title="Título da foto">
  <img src="remote.jpg" alt="Remota">
  <img src="falha.png" alt="Falha">
  <img src="data:image/gif;base64,R0lGOD" alt="Já embutida">
  <img src="" alt="Vazia">
  <script>alert('corpo')</script>
  <iframe src="https://exemplo.com/embed"></iframe>
  <video src="v.mp4"></video>
  <form><label>Nome</label><input name="n"><button>Enviar</button></form>
  <figure><img src="foto.png" alt="Fig"><figcaption>Legenda</figcaption></figure>
  <table class="t"><tr><td colspan="2" style="color:red">1</td></tr></table>
  <pre><code class="language-js" style="color:red">const a = 1 &lt; 2;</code></pre>
  <p><br></p>
</article>
</body>
</html>`

describe('buildSingleFileHtml (HTML único)', () => {
  it('gera um arquivo autocontido, limpo e com imagens embutidas', async () => {
    const calls: string[] = []
    const result = await buildSingleFileHtml(RICH_HTML, async (src) => {
      calls.push(src)
      if (src === 'foto.png') return PNG_DATA
      if (src === 'remote.jpg') return JPEG_DATA
      return null
    })

    // Resolvedor: 3 imagens precisaram ser resolvidas (foto.png duas vezes + remote.jpg + falha.png);
    // data URI não é resolvida e src vazio é descartado.
    expect(calls.sort()).toEqual(['falha.png', 'foto.png', 'foto.png', 'remote.jpg'])
    expect(result.embeddedCount).toBe(3)
    expect(result.failed).toEqual([{ src: 'falha.png', error: 'Não foi possível ler ou baixar a imagem.' }])

    const out = result.html
    // Documento e cabeçalho limpos
    expect(out).toContain('<!DOCTYPE html>')
    expect(out).toContain('<html lang="en">')
    expect(out).toContain('<meta charset="utf-8">')
    expect(out).toContain('<title>Meu Artigo</title>')
    expect(out).toContain(SINGLE_FILE_CSS)
    // Nada de execução, estilos externos ou recursos incorporados
    for (const forbidden of ['<script', 'alert(', 'externo.css', 'color:red', '<iframe', '<video', '<input', '<button', '<form', '<!--', 'javascript:', 'onclick', 'class=', 'style=', 'data-x', 'target=', 'rel=', 'width="100"']) {
      expect(out, `não deveria conter: ${forbidden}`).not.toContain(forbidden)
    }
    // Texto, imagens, links e semântica preservados
    expect(out).toContain('<article id="post">')
    expect(out).toContain('<h1>Olá</h1>')
    expect(out).toContain('<a href="https://exemplo.com">link</a>')
    expect(out).toContain('<a>ruim</a>')
    expect(out).toContain(`<img src="${PNG_DATA}" alt="Foto" title="Título da foto">`)
    expect(out).toContain(`<img src="${JPEG_DATA}" alt="Remota">`)
    expect(out).toContain('<img src="falha.png" alt="Falha">')
    expect(out).toContain('<img src="data:image/gif;base64,R0lGOD" alt="Já embutida">')
    expect(out).not.toContain('Vazia')
    expect(out).toContain('<figcaption>Legenda</figcaption>')
    expect(out).toContain('colspan="2"')
    expect(out).toContain('const a = 1 &lt; 2;')
    expect(out).toContain('<label>Nome</label>')
  })

  it('não chama o resolvedor para imagens já em data URI', async () => {
    const calls: string[] = []
    const result = await buildSingleFileHtml(
      '<!DOCTYPE html><html><head><title>X</title></head><body><p><img src="data:image/png;base64,AAAA" alt="Já"></p></body></html>',
      async (src) => {
        calls.push(src)
        return null
      }
    )
    expect(calls).toEqual([])
    expect(result.embeddedCount).toBe(0)
    expect(result.failed).toEqual([])
    expect(result.html).toContain('<img src="data:image/png;base64,AAAA" alt="Já">')
  })

  it('usa o primeiro h1 como título e pt-BR como idioma padrão quando ausentes', async () => {
    const result = await buildSingleFileHtml(
      '<html><body><h1>Somente H1</h1><p class="x" style="color: blue">Texto</p></body></html>',
      async () => null
    )
    expect(result.html).toContain('<html lang="pt-BR">')
    expect(result.html).toContain('<title>Somente H1</title>')
    expect(result.html).toContain('<p>Texto</p>')
  })
})
