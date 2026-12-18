/**
 * O editor visual precisa que blocos de código de servidor (ex.: <?php ... ?>)
 * sobrevivam ao parsing/serialização do HTML pelo navegador. Sem isso, o parser
 * transforma `<?php ... ?>` em comentário (`<!--?php ... ?-->`).
 *
 * Estratégia: ao carregar o HTML no iframe de design, blocos `<?...?>` que
 * aparecem em conteúdo de texto são trocados por comentários inofensivos
 * `<!--dwphp:BASE64-->`. Ao serializar de volta, os comentários são decodificados
 * para o bloco original. Blocos dentro de atributos não são tocados (atributos
 * preservam `<?...?>` naturalmente).
 */

const RAW_TEXT_ELEMENTS = new Set(['script', 'style', 'textarea', 'title', 'xmp', 'noembed', 'noframes'])

function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return btoa(bin)
}

function fromBase64(b64: string): string {
  const bin = atob(b64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new TextDecoder().decode(bytes)
}

function encodeText(text: string): string {
  return text.replace(/<\?[\s\S]*?\?>/g, (match) => `<!--dwphp:${toBase64(match)}-->`)
}

function scanTagEnd(html: string, from: number): number {
  let quote = ''
  for (let i = from; i < html.length; i++) {
    const ch = html[i]
    if (quote) {
      if (ch === quote) quote = ''
    } else if (ch === '"' || ch === "'") {
      quote = ch
    } else if (ch === '>') {
      return i + 1
    }
  }
  return html.length
}

export function encodeServerBlocks(html: string): string {
  let out = ''
  let text = ''
  const flush = (): void => {
    if (text) {
      out += encodeText(text)
      text = ''
    }
  }
  let i = 0
  const n = html.length
  while (i < n) {
    const lt = html.indexOf('<', i)
    if (lt === -1) {
      text += html.slice(i)
      break
    }
    if (lt > i) text += html.slice(i, lt)
    const next = html[lt + 1] ?? ''

    if (html.startsWith('<!--', lt)) {
      flush()
      const end = html.indexOf('-->', lt + 4)
      const stop = end === -1 ? n : end + 3
      out += html.slice(lt, stop)
      i = stop
      continue
    }
    if (html.startsWith('<![CDATA[', lt)) {
      flush()
      const end = html.indexOf(']]>', lt + 9)
      const stop = end === -1 ? n : end + 3
      out += html.slice(lt, stop)
      i = stop
      continue
    }
    if (next === '?') {
      // Instrução de processamento (PHP) em posição de texto: consome até "?>".
      const end = html.indexOf('?>', lt + 2)
      const stop = end === -1 ? n : end + 2
      text += html.slice(lt, stop)
      i = stop
      continue
    }
    if (next === '!') {
      flush()
      const stop = scanTagEnd(html, lt + 2)
      out += html.slice(lt, stop)
      i = stop
      continue
    }
    if (next === '/') {
      flush()
      const stop = scanTagEnd(html, lt + 2)
      out += html.slice(lt, stop)
      i = stop
      continue
    }
    if (!/[a-zA-Z]/.test(next)) {
      // Um "<" solto no texto (ex.: "a < b").
      text += '<'
      i = lt + 1
      continue
    }

    // Tag de abertura.
    flush()
    const stop = scanTagEnd(html, lt + 1)
    const tag = html.slice(lt, stop)
    out += tag
    i = stop

    const nameMatch = /^<([a-zA-Z][^\s/>]*)/.exec(tag)
    const name = nameMatch ? nameMatch[1].toLowerCase() : ''
    const selfClosing = /\/\s*>$/.test(tag)
    if (name && RAW_TEXT_ELEMENTS.has(name) && !selfClosing) {
      const closeRe = new RegExp(`</${name}(?=[\\s/>])`, 'ig')
      closeRe.lastIndex = i
      const rest = html.slice(i)
      const m = closeRe.exec(rest)
      const rawEnd = m ? i + m.index : n
      // Conteúdo de script/style é texto puro: blocos PHP dentro dele também são preservados.
      out += encodeText(html.slice(i, rawEnd))
      i = rawEnd
    }
  }
  flush()
  return out
}

export function decodeServerBlocks(html: string): string {
  return html.replace(/<!--dwphp:([A-Za-z0-9+/=]+)-->/g, (_match, b64: string) => {
    try {
      return fromBase64(b64)
    } catch {
      return _match
    }
  })
}

/** Verdadeiro se o HTML contém blocos de servidor que precisam de tratamento especial. */
export function hasServerBlocks(html: string): boolean {
  return /<\?[\s\S]*?\?>/.test(html)
}
