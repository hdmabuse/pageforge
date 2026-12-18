import { useEffect, useRef } from 'react'
import { EditorState, Prec, type Extension } from '@codemirror/state'
import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLine,
  highlightActiveLineGutter,
  highlightSpecialChars,
  drawSelection,
  dropCursor,
  rectangularSelection,
  crosshairCursor
} from '@codemirror/view'
import { defaultKeymap, indentWithTab } from '@codemirror/commands'
import { html } from '@codemirror/lang-html'
import {
  syntaxHighlighting,
  HighlightStyle,
  bracketMatching,
  indentOnInput,
  foldGutter,
  foldKeymap
} from '@codemirror/language'
import { closeBrackets, closeBracketsKeymap, autocompletion, completionKeymap } from '@codemirror/autocomplete'
import { highlightSelectionMatches, searchKeymap } from '@codemirror/search'
import { tags } from '@lezer/highlight'
import { activeTabOf, useStore } from '../store/editorStore'
import { refs } from '../lib/refs'
import { clamp } from '../lib/util'

const forgeHighlight = HighlightStyle.define([
  { tag: tags.tagName, color: '#ff8f6b' },
  { tag: tags.angleBracket, color: '#8b93a7' },
  { tag: [tags.attributeName, tags.propertyName], color: '#f6b26b' },
  { tag: [tags.attributeValue, tags.string, tags.special(tags.string)], color: '#9be28f' },
  { tag: [tags.comment], color: '#7a8399', fontStyle: 'italic' },
  { tag: [tags.keyword, tags.operatorKeyword, tags.modifier], color: '#c792ea' },
  { tag: [tags.number, tags.bool, tags.null, tags.atom], color: '#f78c6c' },
  { tag: [tags.meta, tags.contentSeparator], color: '#8b93a7' },
  {
    tag: [tags.className, tags.typeName, tags.function(tags.variableName), tags.definition(tags.variableName)],
    color: '#82aaff'
  },
  { tag: [tags.variableName, tags.name], color: '#e6edf3' },
  { tag: tags.punctuation, color: '#a9b1c4' },
  { tag: tags.invalid, color: '#ff6b6b' }
])

const forgeTheme = EditorView.theme(
  {
    '&': { color: '#e6edf3', backgroundColor: '#171a21', height: '100%' },
    '.cm-content': { caretColor: '#ff9d5c', padding: '8px 0' },
    '.cm-cursor, .cm-dropCursor': { borderLeftColor: '#ff9d5c', borderLeftWidth: '2px' },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
      backgroundColor: 'rgba(72, 118, 190, 0.45)'
    },
    '.cm-activeLine': { backgroundColor: 'rgba(255, 255, 255, 0.035)' },
    '.cm-gutters': {
      backgroundColor: '#14171d',
      color: '#5a6377',
      border: 'none',
      borderRight: '1px solid #262b36'
    },
    '.cm-activeLineGutter': { backgroundColor: 'rgba(255, 255, 255, 0.04)', color: '#c4cbd9' },
    '.cm-lineNumbers .cm-gutterElement': { padding: '0 10px 0 10px', minWidth: '38px' },
    '.cm-foldGutter .cm-gutterElement': { padding: '0 4px' },
    '.cm-matchingBracket': {
      backgroundColor: 'rgba(255, 138, 61, 0.22)',
      outline: '1px solid rgba(255, 138, 61, 0.45)'
    },
    '.cm-selectionMatch': { backgroundColor: 'rgba(255, 210, 120, 0.16)' },
    '.cm-tooltip': { backgroundColor: '#222631', border: '1px solid #3b4252', color: '#e6edf3' },
    '.cm-tooltip-autocomplete ul li[aria-selected]': { backgroundColor: '#2f3d55', color: '#fff' },
    '.cm-panels': { backgroundColor: '#1c2029', color: '#e6edf3' }
  },
  { dark: true }
)

function buildExtensions(applyingRef: { current: boolean }): Extension {
  const customKeys = Prec.high(
    keymap.of([
      {
        key: 'Mod-z',
        preventDefault: true,
        run: () => {
          useStore.getState().undo()
          return true
        }
      },
      {
        key: 'Mod-Shift-z',
        preventDefault: true,
        run: () => {
          useStore.getState().redo()
          return true
        }
      },
      {
        key: 'Mod-y',
        preventDefault: true,
        run: () => {
          useStore.getState().redo()
          return true
        }
      },
      {
        key: 'Mod-s',
        preventDefault: true,
        run: () => {
          void useStore.getState().saveActive()
          return true
        }
      },
      {
        key: 'F5',
        preventDefault: true,
        run: () => {
          void useStore.getState().previewActive()
          return true
        }
      }
    ])
  )

  return [
    lineNumbers(),
    highlightActiveLineGutter(),
    highlightSpecialChars(),
    foldGutter(),
    drawSelection(),
    dropCursor(),
    EditorState.allowMultipleSelections.of(true),
    indentOnInput(),
    bracketMatching(),
    closeBrackets(),
    autocompletion({ activateOnTyping: true, maxRenderedOptions: 12 }),
    rectangularSelection(),
    crosshairCursor(),
    highlightActiveLine(),
    highlightSelectionMatches(),
    html({ matchClosingTags: true, autoCloseTags: true }),
    syntaxHighlighting(forgeHighlight),
    forgeTheme,
    // Quebra visual das linhas longas: evita rolagem horizontal no editor de código.
    EditorView.lineWrapping,
    EditorView.contentAttributes.of({ 'aria-label': 'Código-fonte HTML', spellcheck: 'false' }),
    customKeys,
    keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...searchKeymap, ...foldKeymap, ...completionKeymap, indentWithTab]),
    EditorView.domEventHandlers({
      focus: () => {
        useStore.getState().setFocusArea('code')
      },
      // Interação real do usuário com o código: volta a aceitar eventos de seleção.
      pointerdown: () => {
        refs.ignoreCodeSelectionEvents = false
      },
      mousedown: () => {
        refs.ignoreCodeSelectionEvents = false
      },
      keydown: () => {
        refs.ignoreCodeSelectionEvents = false
      },
      touchstart: () => {
        refs.ignoreCodeSelectionEvents = false
      },
      compositionstart: () => {
        refs.ignoreCodeSelectionEvents = false
      },
      paste: () => {
        refs.ignoreCodeSelectionEvents = false
      },
      cut: () => {
        refs.ignoreCodeSelectionEvents = false
      }
    }),
    EditorView.updateListener.of((update) => {
      if (applyingRef.current) return
      if (update.docChanged) {
        refs.ignoreCodeSelectionEvents = false
        const state = useStore.getState()
        state.setHtml(update.state.doc.toString(), 'Digitação', {
          coalesceKey: `code:${state.activeTabId}`,
          icon: 'edit'
        })
      }
      if (update.selectionSet || update.docChanged) {
        if (refs.suppressCodeSelection) return
        // Eventos de seleção sem interação do usuário (ressincronização interna do CodeMirror
        // após uma troca externa de documento) não devem alterar o elemento selecionado.
        if (!update.docChanged && refs.ignoreCodeSelectionEvents) return
        const head = update.state.selection.main.head
        useStore.getState().selectFromCode(head)
      }
    })
  ]
}

export function CodeEditor(): React.JSX.Element {
  const hostRef = useRef<HTMLDivElement>(null)
  const viewRef = useRef<EditorView | null>(null)
  const applyingRef = useRef(false)

  const activeTabId = useStore((s) => s.activeTabId)
  const html = useStore((s) => activeTabOf(s)?.html ?? '')

  // Cria a instância do CodeMirror uma única vez.
  useEffect(() => {
    if (!hostRef.current) return
    const view = new EditorView({
      parent: hostRef.current,
      state: EditorState.create({
        doc: activeTabOf(useStore.getState())?.html ?? '',
        extensions: buildExtensions(applyingRef)
      })
    })
    viewRef.current = view
    refs.codeView = view
    // Se havia uma revelação pendente (clique em resultado enquanto o modo Design estava ativo), aplica agora.
    const reveal = refs.pendingReveal
    if (reveal) {
      refs.pendingReveal = null
      const len = view.state.doc.length
      const from = clamp(reveal.from, 0, len)
      const to = clamp(reveal.to, from, len)
      refs.suppressCodeSelection = true
      refs.ignoreCodeSelectionEvents = true
      view.dispatch({ selection: { anchor: from, head: to }, scrollIntoView: true })
      refs.suppressCodeSelection = false
      view.focus()
      useStore.getState().selectFromCode(from)
    }
    return () => {
      if (refs.codeView === view) refs.codeView = null
      view.destroy()
      viewRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Sincroniza alterações externas (design, histórico, abrir arquivo, inserções) com o editor.
  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    const current = view.state.doc.toString()
    if (current === html) {
      // Conteúdo já está em sincronia; consome eventual caret pendente apenas se necessário.
      return
    }
    const state = useStore.getState()
    const tab = activeTabOf(state)
    const oldHead = view.state.selection.main.head
    const len = html.length
    let selection: { anchor: number; head: number }

    if (refs.pendingCaret != null) {
      const caret = clamp(refs.pendingCaret, 0, len)
      refs.pendingCaret = null
      selection = { anchor: caret, head: caret }
    } else if (tab?.selection?.source) {
      const from = clamp(tab.selection.source.from, 0, len)
      const to = clamp(tab.selection.source.to, from, len)
      selection = { anchor: from, head: to }
    } else {
      const caret = clamp(oldHead, 0, len)
      selection = { anchor: caret, head: caret }
    }

    applyingRef.current = true
    refs.ignoreCodeSelectionEvents = true
    try {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: html },
        selection,
        scrollIntoView: true
      })
    } finally {
      applyingRef.current = false
    }

    if (!refs.suppressCodeSelection) {
      // Usa o início da seleção (e não a "cabeça"): quando o intervalo cobre um elemento
      // inteiro, a cabeça está no fim dele e o offset cairia no elemento seguinte.
      useStore.getState().selectFromCode(view.state.selection.main.from)
    }
  }, [html, activeTabId])

  return <div ref={hostRef} className="code-host" style={{ height: '100%', width: '100%' }} />
}
