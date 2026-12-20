/**
 * Exportação "HTML único" (single-file HTML): um só arquivo .html com texto + imagens.
 *
 * Formato escolhido (2026): HTML5 semântico, UTF-8, CSS mínimo embutido e imagens
 * embutidas como data URIs. É o formato autocontido mais portátil hoje — abre em
 * qualquer navegador sem rede, não depende de MIME multipart (MHTML) nem de um
 * contêiner binário experimental (Web Bundles/.wbn), e é lido por qualquer parser
 * de HTML, navegador ou LLM.
 *
 * Para tornar o arquivo adequado a LLMs, a exportação:
 *  - remove scripts, folhas de estilo/links externos, iframes, objetos, mídia e
 *    controles de formulário (não há execução nem recursos externos);
 *  - remove comentários e atributos de apresentação (class, style, data-*, eventos etc.),
 *    mantendo a estrutura semântica (títulos, parágrafos, listas, tabelas, links,
 *    figure/figcaption, código, citações);
 *  - preserva `alt`/`title` das imagens e `id`/`href` para âncoras internas;
 *  - embute as imagens como `data:` URIs (as que falharem permanecem com o src original
 *    e são informadas ao usuário).
 */
import { escapeAttr, escapeHtml } from './util'

/** Folha de estilo mínima para leitura confortável do arquivo único (claro/escuro). */
export const SINGLE_FILE_CSS = `:root { color-scheme: light dark; }
body { max-width: 46rem; margin: 2.25rem auto; padding: 0 1.25rem 3rem; font-family: Georgia, "Times New Roman", serif; font-size: 1.05rem; line-height: 1.65; color: #1f2328; background: #ffffff; }
h1, h2, h3, h4, h5, h6 { font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; line-height: 1.25; margin: 1.7em 0 0.55em; }
h1 { font-size: 2rem; } h2 { font-size: 1.55rem; } h3 { font-size: 1.28rem; }
p, ul, ol, dl, blockquote, pre, table, figure { margin: 0 0 1em; }
a { color: #0969da; }
img { max-width: 100%; height: auto; display: block; margin: 1.25rem auto; }
figure { margin: 1.5rem 0; } figcaption { font-family: system-ui, sans-serif; font-size: 0.9rem; color: #57606a; text-align: center; margin-top: 0.4rem; }
blockquote { border-left: 3px solid #d0d7de; padding: 0.1rem 1rem; color: #57606a; }
pre { overflow: auto; padding: 0.9rem 1rem; background: #f6f8fa; border-radius: 6px; font-size: 0.9rem; line-height: 1.5; }
code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 0.92em; }
table { border-collapse: collapse; width: 100%; display: block; overflow-x: auto; }
th, td { border: 1px solid #d0d7de; padding: 0.4rem 0.65rem; text-align: left; vertical-align: top; }
th { background: #f6f8fa; font-family: system-ui, sans-serif; }
hr { border: 0; border-top: 1px solid #d0d7de; margin: 2rem 0; }
@media (prefers-color-scheme: dark) {
  body { color: #e6edf3; background: #0d1117; }
  a { color: #58a6ff; }
  pre, th { background: #161b22; }
  th, td, hr { border-color: #30363d; }
  blockquote { color: #8b949e; border-color: #30363d; }
  figcaption { color: #8b949e; }
}
@media print { body { max-width: none; margin: 0; } pre, table { overflow: visible; } }`

/** Conteúdo que não é texto nem imagem (ou que executaria código) é removido na exportação. */
const REMOVE_SELECTOR = [
  'script', 'noscript', 'template', 'style', 'iframe', 'frame', 'frameset', 'object', 'embed', 'applet', 'canvas', 'svg',
  'video', 'audio', 'source', 'track', 'link', 'base', 'input', 'button', 'select', 'textarea', 'option', 'optgroup',
  'datalist', 'output', 'progress', 'meter', 'dialog'
].join(', ')

/** Atributos mantidos no corpo exportado (o resto é removido para um HTML limpo). */
const KEEP_ATTRS = new Set([
  'href', 'src', 'alt', 'title', 'id', 'lang', 'datetime', 'cite', 'colspan', 'rowspan', 'scope', 'start', 'reversed', 'dir'
])

export interface SingleFileImageFailure {
  src: string
  error: string
}

export interface SingleFileResult {
  html: string
  /** Quantidade de imagens convertidas para data URI nesta exportação. */
  embeddedCount: number
  /** Imagens que não puderam ser lidas/baixadas e mantiveram o src original. */
  failed: SingleFileImageFailure[]
}

/**
 * Gera o HTML único a partir do HTML atual do documento.
 * `resolveImage(src)` deve devolver um data URI (`data:image/...;base64,...`) ou null.
 */
export async function buildSingleFileHtml(
  html: string,
  resolveImage: (src: string) => Promise<string | null>
): Promise<SingleFileResult> {
  const doc = new DOMParser().parseFromString(html ?? '', 'text/html')

  // 1) Remove execução, mídia incorporada, controles de formulário e recursos externos.
  doc.querySelectorAll(REMOVE_SELECTOR).forEach((el) => el.remove())
  // Desembrulha <form>: o texto/rótulos internos permanecem, sem a marcação de formulário.
  doc.querySelectorAll('form').forEach((form) => {
    const parent = form.parentNode
    if (!parent) {
      form.remove()
      return
    }
    while (form.firstChild) parent.insertBefore(form.firstChild, form)
    form.remove()
  })

  // 2) Remove comentários (ruído para leitura por humanos e LLMs).
  const comments: Comment[] = []
  const walker = doc.createTreeWalker(doc, NodeFilter.SHOW_COMMENT)
  while (walker.nextNode()) comments.push(walker.currentNode as Comment)
  comments.forEach((c) => c.remove())

  // 3) Embute as imagens como data URIs e limpa seus atributos.
  const failed: SingleFileImageFailure[] = []
  let embeddedCount = 0
  const images = Array.from(doc.querySelectorAll('img'))
  for (const img of images) {
    const rawSrc = (img.getAttribute('src') ?? '').trim()
    if (!rawSrc) {
      img.remove()
      continue
    }
    let finalSrc = rawSrc
    if (!/^data:/i.test(rawSrc)) {
      try {
        const dataUri = await resolveImage(rawSrc)
        if (dataUri) {
          finalSrc = dataUri
          embeddedCount += 1
        } else {
          failed.push({ src: rawSrc, error: 'Não foi possível ler ou baixar a imagem.' })
        }
      } catch (err) {
        failed.push({ src: rawSrc, error: err instanceof Error ? err.message : String(err) })
      }
    }
    const alt = img.getAttribute('alt') ?? ''
    const title = img.getAttribute('title')
    for (const attr of Array.from(img.attributes)) img.removeAttribute(attr.name)
    img.setAttribute('src', finalSrc)
    img.setAttribute('alt', alt)
    if (title) img.setAttribute('title', title)
  }

  // 4) Remove atributos de apresentação/comportamento de todos os elementos do corpo.
  for (const el of Array.from(doc.body.querySelectorAll('*'))) {
    for (const attr of Array.from(el.attributes)) {
      if (!KEEP_ATTRS.has(attr.name.toLowerCase())) el.removeAttribute(attr.name)
    }
    if (el.tagName === 'A') {
      const href = el.getAttribute('href')
      if (href && /^\s*javascript:/i.test(href)) el.removeAttribute('href')
    }
  }

  // 5) Cabeçalho limpo: título, idioma, codificação e CSS mínimo embutido.
  const heading = doc.querySelector('h1')?.textContent?.replace(/\s+/g, ' ').trim()
  const title = (doc.title || heading || 'Documento').replace(/\s+/g, ' ').trim()
  const lang = doc.documentElement.getAttribute('lang')?.trim() || 'pt-BR'
  const bodyContent = doc.body.innerHTML.trim()

  const out = [
    '<!DOCTYPE html>',
    `<html lang="${escapeAttr(lang)}">`,
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeHtml(title)}</title>`,
    '<style>',
    SINGLE_FILE_CSS,
    '</style>',
    '</head>',
    '<body>',
    bodyContent,
    '</body>',
    '</html>',
    ''
  ].join('\n')

  return { html: out, embeddedCount, failed }
}
