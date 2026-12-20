/**
 * Conversões Markdown ↔ HTML usadas para ler arquivos .md no editor e exportar
 * o documento atual como Markdown (GFM — GitHub Flavored Markdown).
 *
 * - Markdown → HTML: `marked` (GFM: tabelas, listas de tarefas, riscado, blocos cercados).
 * - HTML → Markdown: `turndown` + `turndown-plugin-gfm`.
 */
import { marked } from 'marked'
import TurndownService from 'turndown'
import { gfm } from 'turndown-plugin-gfm'
import { escapeHtml } from './util'

const MARKDOWN_EXT_RE = /\.(md|markdown|mdown|mkd)$/i

export const MARKDOWN_EXTENSIONS = ['md', 'markdown', 'mdown', 'mkd']

/** Verdadeiro se o caminho/nome terminar com uma extensão Markdown conhecida. */
export function isMarkdownPath(pathOrName: string): boolean {
  return MARKDOWN_EXT_RE.test((pathOrName ?? '').trim())
}

/** Remove a extensão do nome do arquivo (mantendo o diretório, se houver). */
export function stripExtension(pathOrName: string): string {
  const baseStart = Math.max(pathOrName.lastIndexOf('/'), pathOrName.lastIndexOf('\\'))
  const dot = pathOrName.lastIndexOf('.')
  return dot > baseStart + 1 ? pathOrName.slice(0, dot) : pathOrName
}

/** Título padrão para um documento Markdown aberto: nome do arquivo sem extensão. */
export function markdownTitleFor(pathOrName: string): string {
  const base = pathOrName.split(/[\\/]/).pop() || pathOrName
  return stripExtension(base).trim() || 'Documento'
}

/**
 * Converte um texto Markdown em um documento HTML5 completo e limpo, pronto para
 * ser editado visualmente no PageForge.
 */
export function markdownToHtmlDocument(markdown: string, title: string): string {
  let body: string
  try {
    const rendered = marked.parse(markdown ?? '', { gfm: true, breaks: false, async: false })
    body = typeof rendered === 'string' ? rendered : String(rendered)
  } catch {
    body = `<pre>${escapeHtml(markdown ?? '')}</pre>`
  }
  return [
    '<!DOCTYPE html>',
    '<html lang="pt-BR">',
    '<head>',
    '<meta charset="utf-8">',
    `<title>${escapeHtml(title || 'Documento')}</title>`,
    '</head>',
    '<body>',
    body.trim(),
    '</body>',
    '</html>',
    ''
  ].join('\n')
}

function createTurndown(): TurndownService {
  const td = new TurndownService({
    headingStyle: 'atx',
    hr: '---',
    bulletListMarker: '-',
    codeBlockStyle: 'fenced',
    emDelimiter: '*',
    strongDelimiter: '**',
    linkStyle: 'inlined'
  })
  td.use(gfm)
  // GFM usa ~~texto~~ (dois tis) para riscado, forma mais reconhecida por renderizadores e LLMs.
  td.addRule('strikethroughDouble', {
    filter: (node) => ['DEL', 'S', 'STRIKE'].includes(node.nodeName),
    replacement: (content) => `~~${content}~~`
  })
  // Conteúdo que não faz parte do corpo textual do documento.
  td.remove(['head', 'title', 'meta', 'link', 'style', 'script', 'noscript', 'template', 'iframe', 'object', 'embed', 'canvas'])
  return td
}

function normalizeMarkdown(markdown: string): string {
  return (
    markdown
      .replace(/\r\n?/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim() + '\n'
  )
}

/**
 * Converte o HTML do documento (completo ou fragmento) em Markdown GFM.
 * Imagens são preservadas como `![alt](src)` (data URIs permanecem data URIs).
 */
export function htmlToMarkdown(html: string): string {
  try {
    const td = createTurndown()
    return normalizeMarkdown(td.turndown(html ?? ''))
  } catch {
    return ''
  }
}
