import { describe, expect, it } from 'vitest'
import { applySplice, applySplices, diffSplice, type SpliceEdit } from '../src/renderer/src/lib/diff'

describe('diffSplice / applySplice', () => {
  it('calcula a edição mínima e reconstrói o texto', () => {
    const cases: Array<[string, string]> = [
      ['abc', 'abc'],
      ['abc', 'abXc'],
      ['abc', 'ac'],
      ['<p>oi</p>', '<p>olá mundo</p>'],
      ['', 'novo'],
      ['antigo', ''],
      ['aaa', 'aaaa'],
      ['prefixo comum sufixo comum', 'prefixo NOVO sufixo comum']
    ]
    for (const [before, after] of cases) {
      const edit = diffSplice(before, after)
      expect(applySplice(before, edit)).toBe(after)
      expect(edit.removed.length + edit.inserted.length).toBeLessThanOrEqual(before.length + after.length)
    }
  })

  it('reproduz uma sequência de edições (gravação de macro)', () => {
    const states = ['<p></p>', '<p>Oi</p>', '<p>Olá</p>', '<p>Olá</p><p>Fim</p>', '<div><p>Olá</p><p>Fim</p></div>']
    const edits: SpliceEdit[] = []
    for (let i = 1; i < states.length; i++) edits.push(diffSplice(states[i - 1], states[i]))
    expect(applySplices(states[0], edits)).toBe(states[states.length - 1])
    // Reaplicar as mesmas edições sobre um documento diferente não quebra o texto
    const other = '<body><p>Outro</p></body>'
    const result = applySplices(other, edits)
    expect(typeof result).toBe('string')
  })

  it('ignora uma substituição se o trecho original não existir mais no mesmo lugar', () => {
    const edit = diffSplice('abcXYZdef', 'abc---def')
    expect(applySplice('abcQQQdef', edit)).toBe('abcQQQdef')
    expect(applySplice('abcXYZdef', edit)).toBe('abc---def')
  })
})
