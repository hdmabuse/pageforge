import { describe, expect, it } from 'vitest'
import {
  lineColumnAt,
  p5AllElements,
  p5ElementAtPath,
  p5SelectionAtOffset,
  p5SelectionAtPath,
  p5SourceRangeAtPath,
  parseDocument
} from '../src/renderer/src/lib/sourceMap'

const HTML = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title>Teste</title>
</head>
<body>
<h1 id="titulo">Olá</h1>
<table>
  <tbody>
    <tr>
      <td><img src="foto.jpg" alt="Foto"></td>
    </tr>
  </tbody>
</table>
<p>Texto final</p>
</body>
</html>`

describe('sourceMap (parse5)', () => {
  it('encontra elementos por path relativo ao body', () => {
    const title = p5SelectionAtPath(HTML, [0])
    expect(title?.tag).toBe('h1')
    expect(title?.attrs.id).toBe('titulo')
    expect(title?.source).not.toBeNull()
    expect(HTML.slice(title!.source!.from, title!.source!.to)).toBe('<h1 id="titulo">Olá</h1>')

    const img = p5SelectionAtPath(HTML, [1, 0, 0, 0, 0])
    expect(img?.tag).toBe('img')
    expect(img?.source).not.toBeNull()
    expect(HTML.slice(img!.source!.from, img!.source!.to)).toBe('<img src="foto.jpg" alt="Foto">')

    // <body> é o path vazio
    const body = p5SelectionAtPath(HTML, [])
    expect(body?.tag).toBe('body')
    expect(body?.inBody).toBe(true)
  })

  it('retorna null para paths inexistentes', () => {
    expect(p5SelectionAtPath(HTML, [9, 9])).toBeNull()
    expect(p5SourceRangeAtPath(HTML, [0, 5])).toBeNull()
  })

  it('mapeia offset do código para o elemento mais interno', () => {
    const pIndex = HTML.indexOf('Texto final')
    const sel = p5SelectionAtOffset(HTML, pIndex)
    expect(sel?.tag).toBe('p')
    expect(sel?.path).toEqual([2])

    const imgIndex = HTML.indexOf('<img')
    const imgSel = p5SelectionAtOffset(HTML, imgIndex + 2)
    expect(imgSel?.tag).toBe('img')
    expect(imgSel?.path).toEqual([1, 0, 0, 0, 0])

    const h1Open = HTML.indexOf('<h1')
    expect(p5SelectionAtOffset(HTML, h1Open)?.tag).toBe('h1')

    const titleText = HTML.indexOf('Teste')
    const titleSel = p5SelectionAtOffset(HTML, titleText)
    expect(titleSel?.tag).toBe('title')
    expect(titleSel?.path).toBeNull()
    expect(titleSel?.inBody).toBe(false)
  })

  it('lista todos os elementos com paths consistentes', () => {
    const all = p5AllElements(HTML)
    const tags = all.map((e) => e.node.tagName)
    expect(tags).toContain('html')
    expect(tags).toContain('img')
    expect(tags).toContain('tbody')
    const table = all.find((e) => e.node.tagName === 'table')
    expect(table?.path).toEqual([1])
    expect(p5ElementAtPath(parseDocument(HTML), table!.path!)?.tagName).toBe('table')
  })

  it('trata documentos frameset usando o frameset como raiz', () => {
    const framesetHtml = `<!DOCTYPE html><html><head><title>F</title></head><frameset cols="150,50%"><frame src="a.html" name="leftFrame"><frame src="b.html" name="mainFrame"></frameset></html>`
    const left = p5SelectionAtPath(framesetHtml, [0])
    expect(left?.tag).toBe('frame')
    expect(left?.attrs.name).toBe('leftFrame')
    const root = p5SelectionAtPath(framesetHtml, [])
    expect(root?.tag).toBe('frameset')
    expect(p5SelectionAtOffset(framesetHtml, framesetHtml.indexOf('b.html'))?.tag).toBe('frame')
  })

  it('calcula linha e coluna de offsets', () => {
    expect(lineColumnAt(HTML, 0)).toEqual({ line: 1, column: 1 })
    const pIndex = HTML.indexOf('<p>')
    const lc = lineColumnAt(HTML, pIndex)
    expect(lc.line).toBe(16)
    expect(lc.column).toBe(1)
  })
})
