import type { EditorView } from '@codemirror/view'

export interface DesignApi {
  /** Insere HTML na posição atual do cursor no design e devolve o HTML serializado resultante. */
  insertHtml(html: string): string | null
  focus(): void
  scrollToPath(path: number[] | null): void
  getFrame(): HTMLIFrameElement | null
  /** Informa se há uma seleção/cursor utilizável dentro do iframe. */
  hasCaret(): boolean
}

/**
 * Referências imperativas compartilhadas entre componentes e store
 * (o editor de código e o iframe de design).
 */
export const refs: {
  codeView: EditorView | null
  design: DesignApi | null
  suppressCodeSelection: boolean
  /**
   * Verdadeiro após uma seleção definida programaticamente no CodeMirror. Eventos de
   * seleção gerados pela sincronização interna do editor (sem interação do usuário) são
   * ignorados até que o usuário interaja com o código (pointerdown/keydown/paste etc.).
   */
  ignoreCodeSelectionEvents: boolean
  pendingCaret: number | null
  /** Seleção a aplicar quando o editor de código for montado (ex.: clicar em um resultado estando no modo Design). */
  pendingReveal: { from: number; to: number } | null
} = {
  codeView: null,
  design: null,
  suppressCodeSelection: false,
  ignoreCodeSelectionEvents: false,
  pendingCaret: null,
  pendingReveal: null
}
