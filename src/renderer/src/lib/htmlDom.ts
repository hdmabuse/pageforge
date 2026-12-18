/**
 * Utilitários de DOM para o documento HTML (ambiente de renderer/navegador).
 * Toda conversão texto <-> DOM passa por encodeServerBlocks/decodeServerBlocks
 * para preservar blocos de servidor (<?php ... ?>, etc.).
 */
import { decodeServerBlocks, encodeServerBlocks } from './serverBlocks'

export function parseHtmlDocument(html: string): Document {
  return new DOMParser().parseFromString(encodeServerBlocks(html), 'text/html')
}

export function serializeHtmlDocument(doc: Document): string {
  const doctype = doc.doctype ? new XMLSerializer().serializeToString(doc.doctype) : '<!DOCTYPE html>'
  return decodeServerBlocks(`${doctype}\n${doc.documentElement.outerHTML}`)
}

/** Elemento raiz endereçado por path: <body> (o DOMParser devolve <frameset> em document.body quando aplicável). */
export function documentRoot(doc: Document): Element {
  return doc.body ?? doc.documentElement
}

/** Path de um elemento relativo ao body, usando índices entre os filhos-elemento. */
export function getElementPath(el: Element, doc: Document = el.ownerDocument): number[] | null {
  const root = documentRoot(doc)
  if (el === root) return []
  const path: number[] = []
  let current: Element | null = el
  while (current && current !== root) {
    const parent: Element | null = current.parentElement
    if (!parent) return null
    const index = Array.prototype.indexOf.call(parent.children, current)
    if (index < 0) return null
    path.unshift(index)
    current = parent
  }
  return current === root ? path : null
}

export function getElementByPath(doc: Document, path: number[]): Element | null {
  let current: Element | null = documentRoot(doc)
  for (const index of path) {
    if (!current) return null
    current = current.children[index] ?? null
  }
  return current
}

export function applyToElement(
  html: string,
  path: number[],
  mutate: (el: Element, doc: Document) => void
): string {
  const doc = parseHtmlDocument(html)
  const el = getElementByPath(doc, path)
  if (!el) return html
  mutate(el, doc)
  return serializeHtmlDocument(doc)
}

export function describeElement(el: Element): Record<string, string> {
  const out: Record<string, string> = {}
  for (const attr of Array.from(el.attributes)) out[attr.name.toLowerCase()] = attr.value
  return out
}

export interface DomSelectionSnapshot {
  tag: string
  attrs: Record<string, string>
  path: number[] | null
  inBody: boolean
  text: string
}

/** Instantâneo (para o inspetor) de um elemento do DOM vivo (iframe de design). */
export function snapshotElement(el: Element): DomSelectionSnapshot {
  const doc = el.ownerDocument
  const root = documentRoot(doc)
  const path = getElementPath(el, doc)
  return {
    tag: el.tagName.toLowerCase(),
    attrs: describeElement(el),
    path,
    inBody: path !== null,
    text: (el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 120)
  }
}

export function isAbsoluteLayer(el: Element): boolean {
  const style = (el as HTMLElement).style
  const pos = style?.position
  return pos === 'absolute' || pos === 'fixed'
}

export function getStyleObject(el: Element): Record<string, string> {
  const out: Record<string, string> = {}
  const styleAttr = el.getAttribute('style')
  if (!styleAttr) return out
  // Usa o próprio DOM para normalizar a declaração.
  const dummy = el.ownerDocument.createElement('div')
  dummy.setAttribute('style', styleAttr)
  for (let i = 0; i < dummy.style.length; i++) {
    const prop = dummy.style[i]
    out[prop] = dummy.style.getPropertyValue(prop)
  }
  return out
}

export function setStyleProperty(el: Element, property: string, value: string): void {
  const htmlEl = el as HTMLElement
  if (!htmlEl.style) return
  if (value === '' || value === null || value === undefined) htmlEl.style.removeProperty(property)
  else htmlEl.style.setProperty(property, value)
  if (!htmlEl.getAttribute('style')) htmlEl.removeAttribute('style')
}

export function setAttr(el: Element, name: string, value: string | null): void {
  if (value === null || value === '') el.removeAttribute(name)
  else el.setAttribute(name, value)
}

/** Procura o ancestral mais próximo que satisfaz o predicado. */
export function closestTag(el: Element, tags: string[]): Element | null {
  let current: Element | null = el
  const set = new Set(tags)
  while (current) {
    if (set.has(current.tagName.toLowerCase())) return current
    current = current.parentElement
  }
  return null
}

/** Índice (path) de um ancestral de `el` dentro do body. */
export function ancestorPath(el: Element, ancestor: Element, doc: Document): number[] | null {
  return getElementPath(ancestor, doc)
}
