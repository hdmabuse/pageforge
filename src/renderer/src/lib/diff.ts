/**
 * Representação mínima de uma edição de texto: remove `removed.length`
 * caracteres a partir de `start` e insere `inserted`.
 */
export interface SpliceEdit {
  start: number
  removed: string
  inserted: string
}

/** Calcula a edição mínima (prefixo/sufixo comum) que transforma `before` em `after`. */
export function diffSplice(before: string, after: string): SpliceEdit {
  if (before === after) return { start: 0, removed: '', inserted: '' }
  let prefix = 0
  const maxPrefix = Math.min(before.length, after.length)
  while (prefix < maxPrefix && before.charCodeAt(prefix) === after.charCodeAt(prefix)) prefix++
  let suffix = 0
  const maxSuffix = Math.min(before.length - prefix, after.length - prefix)
  while (
    suffix < maxSuffix &&
    before.charCodeAt(before.length - 1 - suffix) === after.charCodeAt(after.length - 1 - suffix)
  ) {
    suffix++
  }
  return {
    start: prefix,
    removed: before.slice(prefix, before.length - suffix),
    inserted: after.slice(prefix, after.length - suffix)
  }
}

export function applySplice(text: string, edit: SpliceEdit): string {
  const start = Math.max(0, Math.min(edit.start, text.length))
  const end = start + edit.removed.length
  // Edição de substituição: só se aplica se o trecho removido ainda estiver exatamente no
  // mesmo lugar. Se o documento mudou desde a gravação, o passo é ignorado (em vez de
  // corromper o texto). Inserções puras (removed vazio) são sempre aplicadas no offset.
  if (edit.removed.length > 0 && (end > text.length || text.slice(start, end) !== edit.removed)) {
    return text
  }
  return text.slice(0, start) + edit.inserted + text.slice(end)
}

export function applySplices(text: string, edits: SpliceEdit[]): string {
  return edits.reduce((acc, edit) => applySplice(acc, edit), text)
}
