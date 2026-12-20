import { describe, expect, it } from 'vitest'
import {
  htmlToMarkdown,
  isMarkdownPath,
  markdownTitleFor,
  markdownToHtmlDocument,
  stripExtension
} from '../src/renderer/src/lib/markdown'

describe('utilitários de Markdown', () => {
  it('detecta extensões Markdown e extrai o título a partir do nome do arquivo', () => {
    expect(isMarkdownPath('/a/b/nota.md')).toBe(true)
    expect(isMarkdownPath('LEIAME.MARKDOWN')).toBe(true)
    expect(isMarkdownPath('arquivo.mkd')).toBe(true)
    expect(isMarkdownPath('pagina.html')).toBe(false)
    expect(isMarkdownPath('sem_extensao')).toBe(false)
    expect(stripExtension('/a/b/nota.md')).toBe('/a/b/nota')
    expect(stripExtension('sem_extensao')).toBe('sem_extensao')
    expect(markdownTitleFor('/tmp/Minha Nota.md')).toBe('Minha Nota')
    expect(markdownTitleFor('C:\\docs\\artigo.markdown')).toBe('artigo')
  })
})

describe('markdownToHtmlDocument', () => {
  it('gera um documento HTML5 completo com GFM (títulos, listas, tabelas, imagens, código)', () => {
    const md = [
      '# Título principal',
      '',
      'Parágrafo com **negrito**, *itálico* e [link](https://exemplo.com).',
      '',
      '- item 1',
      '- item 2',
      '',
      '| A | B |',
      '| - | - |',
      '| 1 | 2 |',
      '',
      '![Foto](foto.png)',
      '',
      '```js',
      'const x = 1',
      '```',
      ''
    ].join('\n')
    const html = markdownToHtmlDocument(md, 'Minha Página')
    expect(html).toContain('<!DOCTYPE html>')
    expect(html).toContain('<html lang="pt-BR">')
    expect(html).toContain('<meta charset="utf-8">')
    expect(html).toContain('<title>Minha Página</title>')
    expect(html).toContain('<h1>Título principal</h1>')
    expect(html).toContain('<strong>negrito</strong>')
    expect(html).toContain('<em>itálico</em>')
    expect(html).toContain('<a href="https://exemplo.com">link</a>')
    expect(html).toContain('<li>item 1</li>')
    expect(html).toContain('<table>')
    expect(html).toContain('<img src="foto.png" alt="Foto">')
    expect(html).toContain('<code class="language-js">')
  })

  it('escapa o título e lida com Markdown vazio', () => {
    const html = markdownToHtmlDocument('', 'A < B & C')
    expect(html).toContain('<title>A &lt; B &amp; C</title>')
    expect(html).toContain('<body>')
    expect(html).toContain('</body>')
  })
})

describe('htmlToMarkdown', () => {
  it('converte o documento em Markdown GFM sem incluir head, título, estilos ou scripts', () => {
    const html = [
      '<!DOCTYPE html><html lang="pt-BR"><head><title>Não deve aparecer</title>',
      '<style>p{color:red}</style><script>alert(1)</script></head><body>',
      '<h1>Olá</h1>',
      '<p>Texto com <strong>forte</strong>, <em>ênfase</em>, <del>riscado</del> e <a href="x.html">link</a>.</p>',
      '<ul><li>Um</li><li>Dois</li></ul>',
      '<table><thead><tr><th>A</th><th>B</th></tr></thead><tbody><tr><td>1</td><td>2</td></tr></tbody></table>',
      '<figure><img src="foto.png" alt="Foto"><figcaption>Legenda</figcaption></figure>',
      '<pre><code class="language-js">const a = 1;</code></pre>',
      '<blockquote><p>Citação</p></blockquote>',
      '</body></html>'
    ].join('')
    const md = htmlToMarkdown(html)
    expect(md).not.toContain('Não deve aparecer')
    expect(md).not.toContain('color:red')
    expect(md).not.toContain('alert')
    expect(md).toContain('# Olá')
    expect(md).toContain('**forte**')
    expect(md).toContain('*ênfase*')
    expect(md).toContain('~~riscado~~')
    expect(md).toContain('[link](x.html)')
    expect(md).toMatch(/-\s+Um/)
    expect(md).toMatch(/-\s+Dois/)
    expect(md).toContain('| A | B |')
    expect(md).toContain('| 1 | 2 |')
    expect(md).toContain('![Foto](foto.png)')
    expect(md).toContain('Legenda')
    expect(md).toMatch(/```js\nconst a = 1;\n```/)
    expect(md).toContain('> Citação')
    expect(md.endsWith('\n')).toBe(true)
  })

  it('ida e volta (Markdown → HTML → Markdown) preserva a estrutura essencial', () => {
    const original = '# Relatório\n\nIntrodução com **destaque** e [site](https://exemplo.com).\n\n## Itens\n\n- Primeiro\n- Segundo\n\n| Nome | Valor |\n| --- | --- |\n| A | 10 |\n\n![Gráfico](grafico.png)\n'
    const html = markdownToHtmlDocument(original, 'Relatório')
    const md = htmlToMarkdown(html)
    expect(md).toContain('# Relatório')
    expect(md).toContain('**destaque**')
    expect(md).toContain('[site](https://exemplo.com)')
    expect(md).toContain('## Itens')
    expect(md).toMatch(/-\s+Primeiro/)
    expect(md).toMatch(/-\s+Segundo/)
    expect(md).toContain('| Nome | Valor |')
    expect(md).toContain('| A | 10 |')
    expect(md).toContain('![Gráfico](grafico.png)')
  })

  it('retorna string vazia com segurança para HTML inválido', () => {
    expect(typeof htmlToMarkdown('<div><p>ok</p></div>')).toBe('string')
  })
})
