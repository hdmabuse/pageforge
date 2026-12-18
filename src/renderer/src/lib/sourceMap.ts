/**
 * Mapeamento entre posições do código-fonte HTML e elementos do DOM,
 * usando o parse5 (que fornece offsets de origem de cada nó).
 *
 * Este módulo é puro (não depende de DOMParser), então também roda em testes Node.
 */
import { parse } from 'parse5'
import type { DefaultTreeAdapterMap } from 'parse5'

export type P5Node = DefaultTreeAdapterMap['node']
export type P5Element = DefaultTreeAdapterMap['element']
export type P5Parent = DefaultTreeAdapterMap['parentNode']
export type P5Document = DefaultTreeAdapterMap['document']

export interface SourceRange {
  from: number
  to: number
}

export interface SourceSelection {
  path: number[] | null
  tag: string
  attrs: Record<string, string>
  inBody: boolean
  source: SourceRange | null
}

let cacheHtml: string | null = null
let cacheDoc: P5Document | null = null

export function parseDocument(html: string): P5Document {
  if (cacheDoc && cacheHtml === html) return cacheDoc
  const doc = parse(html, { sourceCodeLocationInfo: true })
  cacheHtml = html
  cacheDoc = doc
  return doc
}

export function isElement(node: P5Node): node is P5Element {
  return typeof (node as P5Element).tagName === 'string' && (node as P5Element).namespaceURI !== undefined
}

function elementChildren(node: P5Parent): P5Element[] {
  return node.childNodes.filter(isElement)
}

function findElement(doc: P5Document, tagName: string): P5Element | null {
  const stack: P5Node[] = [...doc.childNodes]
  while (stack.length) {
    const node = stack.shift() as P5Node
    if (isElement(node)) {
      if (node.tagName === tagName) return node
      stack.unshift(...node.childNodes)
    }
  }
  return null
}

/**
 * Elemento raiz das "camadas" endereçadas por path. Segue a mesma regra de document.body:
 * <body> quando existe; em documentos frameset, o próprio <frameset> (que o DOMParser
 * devolve em doc.body); caso contrário, <html>.
 */
export function sourceRoot(doc: P5Document): P5Element | null {
  const body = findElement(doc, 'body')
  if (body) return body
  const html = findElement(doc, 'html')
  if (!html) return null
  const frameset = elementChildren(html).find((c) => c.tagName === 'frameset')
  return frameset ?? html
}

export function p5ElementAtPath(doc: P5Document, path: number[]): P5Element | null {
  let current: P5Element | null = sourceRoot(doc)
  for (const index of path) {
    if (!current) return null
    const kids = elementChildren(current)
    current = kids[index] ?? null
  }
  return current
}

export function p5PathOf(node: P5Element, doc: P5Document): number[] | null {
  const root = sourceRoot(doc)
  if (!root) return null
  const path: number[] = []
  let current: P5Element | null = node
  while (current && current !== root) {
    const parent = current.parentNode as P5Parent | null
    if (!parent) return null
    const index = elementChildren(parent).indexOf(current)
    if (index < 0) return null
    path.unshift(index)
    current = parent as P5Element
  }
  if (current !== root) return null
  return path
}

function attrsRecord(node: P5Element): Record<string, string> {
  const out: Record<string, string> = {}
  for (const attr of node.attrs) out[attr.name] = attr.value
  return out
}

function locationOf(node: P5Node): SourceRange | null {
  const loc = node.sourceCodeLocation
  if (!loc) return null
  return { from: loc.startOffset, to: loc.endOffset }
}

export function p5SelectionAtPath(html: string, path: number[]): SourceSelection | null {
  const doc = parseDocument(html)
  const node = p5ElementAtPath(doc, path)
  if (!node) return null
  return {
    path,
    tag: node.tagName.toLowerCase(),
    attrs: attrsRecord(node),
    inBody: true,
    source: locationOf(node)
  }
}

export function p5SourceRangeAtPath(html: string, path: number[]): SourceRange | null {
  const doc = parseDocument(html)
  const node = p5ElementAtPath(doc, path)
  return node ? locationOf(node) : null
}

function describe(node: P5Element, path: number[] | null, inBody: boolean): SourceSelection {
  return {
    path,
    tag: node.tagName.toLowerCase(),
    attrs: attrsRecord(node),
    inBody,
    source: locationOf(node)
  }
}

/** Encontra o elemento mais interno que contém o offset indicado do código-fonte. */
export function p5SelectionAtOffset(html: string, offset: number): SourceSelection | null {
  const doc = parseDocument(html)
  const root = sourceRoot(doc)
  if (!root) return null
  const pos = Math.max(0, Math.min(offset, html.length))

  const search = (start: P5Element): P5Element | null => {
    let found: P5Element | null = null
    for (const child of elementChildren(start)) {
      const loc = child.sourceCodeLocation
      if (!loc) continue
      if (loc.startOffset <= pos && pos < loc.endOffset) {
        found = search(child) ?? child
      }
    }
    return found
  }

  // 1) Tenta dentro do body.
  let target: P5Element | null = null
  if (root.tagName === 'body') {
    const rootLoc = root.sourceCodeLocation
    if (rootLoc && pos >= rootLoc.startOffset && pos < rootLoc.endOffset) {
      target = search(root) ?? root
    }
  } else {
    target = search(root) ?? root
  }

  // 2) Fora do body (head, doctype, etc.): procura a partir do <html>.
  if (!target) {
    const htmlEl = findElement(doc, 'html')
    if (htmlEl) target = search(htmlEl) ?? htmlEl
  }
  if (!target) return null

  const path = p5PathOf(target, doc)
  if (path === null) {
    // Elemento no <head> ou anterior ao <body>: sem path, mas ainda útil para o inspetor.
    return describe(target, null, false)
  }
  return describe(target, path, true)
}

/** Lista de todos os elementos do documento com seus paths (úteis para relatórios). */
export function p5AllElements(html: string): Array<{ node: P5Element; path: number[] | null }> {
  const doc = parseDocument(html)
  const out: Array<{ node: P5Element; path: number[] | null }> = []
  const visit = (node: P5Parent): void => {
    for (const child of node.childNodes) {
      if (!isElement(child)) continue
      out.push({ node: child, path: p5PathOf(child, doc) })
      visit(child)
    }
  }
  visit(doc)
  return out
}

/** Número da linha (1-based) e coluna de um offset no texto. */
export function lineColumnAt(text: string, offset: number): { line: number; column: number } {
  let line = 1
  let lastNl = -1
  const limit = Math.min(offset, text.length)
  for (let i = 0; i < limit; i++) {
    if (text.charCodeAt(i) === 10) {
      line++
      lastNl = i
    }
  }
  return { line, column: limit - lastNl }
}
