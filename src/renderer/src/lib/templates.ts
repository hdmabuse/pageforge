export const EMPTY_DOCUMENT_TITLE = 'Documento sem título'

export function newDocumentHtml(title = EMPTY_DOCUMENT_TITLE): string {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title>${title}</title>
</head>
<body>
<p><br></p>
</body>
</html>
`
}

export interface FramesetLayout {
  id: string
  label: string
  rows?: string
  cols?: string
  frames: Array<{ name: string; src: string; title: string }>
}

export const FRAMESET_LAYOUTS: FramesetLayout[] = [
  {
    id: 'cols-2',
    label: 'Duas colunas (50% / 50%)',
    cols: '50%,50%',
    frames: [
      { name: 'leftFrame', src: 'esquerda.html', title: 'Quadro esquerdo' },
      { name: 'mainFrame', src: 'principal.html', title: 'Quadro principal' }
    ]
  },
  {
    id: 'cols-2-narrow',
    label: 'Duas colunas (150 px à esquerda)',
    cols: '150,50%',
    frames: [
      { name: 'leftFrame', src: 'menu.html', title: 'Menu' },
      { name: 'mainFrame', src: 'principal.html', title: 'Conteúdo' }
    ]
  },
  {
    id: 'rows-2',
    label: 'Duas linhas (50% / 50%)',
    rows: '50%,50%',
    frames: [
      { name: 'topFrame', src: 'topo.html', title: 'Quadro superior' },
      { name: 'mainFrame', src: 'principal.html', title: 'Quadro inferior' }
    ]
  },
  {
    id: 'rows-3',
    label: 'Três linhas (topo / meio / rodapé)',
    rows: '80,*,60',
    frames: [
      { name: 'topFrame', src: 'topo.html', title: 'Topo' },
      { name: 'mainFrame', src: 'principal.html', title: 'Conteúdo' },
      { name: 'bottomFrame', src: 'rodape.html', title: 'Rodapé' }
    ]
  },
  {
    id: 'nested',
    label: 'Colunas com a esquerda dividida em duas linhas',
    cols: '25%,75%',
    rows: '50%,50%',
    frames: [
      { name: 'topLeftFrame', src: 'topo.html', title: 'Superior esquerdo' },
      { name: 'bottomLeftFrame', src: 'menu.html', title: 'Inferior esquerdo' },
      { name: 'mainFrame', src: 'principal.html', title: 'Conteúdo' }
    ]
  }
]

export function buildFramesetHtml(layout: FramesetLayout, title = 'Documento com quadros'): string {
  const docTitle = title || 'Documento com quadros'
  const head = `<head>\n<meta charset="utf-8">\n<title>${docTitle}</title>\n</head>`
  let body = ''
  if (layout.id === 'nested') {
    body = `<frameset cols="${layout.cols}">
  <frameset rows="${layout.rows}">
    <frame src="${layout.frames[0].src}" name="${layout.frames[0].name}" title="${layout.frames[0].title}">
    <frame src="${layout.frames[1].src}" name="${layout.frames[1].name}" title="${layout.frames[1].title}">
  </frameset>
  <frame src="${layout.frames[2].src}" name="${layout.frames[2].name}" title="${layout.frames[2].title}">
  <noframes>
    <body>
      <p>Seu navegador não suporta quadros (frames).</p>
    </body>
  </noframes>
</frameset>`
  } else {
    const sizing = layout.rows ? `rows="${layout.rows}"` : `cols="${layout.cols}"`
    const frames = layout.frames
      .map((f) => `  <frame src="${f.src}" name="${f.name}" title="${f.title}">`)
      .join('\n')
    body = `<frameset ${sizing}>\n${frames}\n  <noframes>\n    <body>\n      <p>Seu navegador não suporta quadros (frames).</p>\n    </body>\n  </noframes>\n</frameset>`
  }
  return `<!DOCTYPE html>\n<html lang="pt-BR">\n${head}\n${body}\n</html>\n`
}
