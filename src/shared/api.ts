/** Contrato da API exposta pelo preload ao renderer (window.pageforge). */

export interface OpenFileResult {
  canceled: boolean
  filePath?: string
  content?: string
  error?: string
}

export interface SaveFileResult {
  canceled: boolean
  filePath?: string
  error?: string
}

/** Tipo de arquivo usado no diálogo "Salvar como": página HTML ou documento Markdown. */
export type SaveKind = 'html' | 'markdown'

export interface AppInfo {
  version: string
  platform: NodeJS.Platform | string
  electron: string
  chrome: string
  node: string
  userData: string
  home: string
  tmp: string
}

export interface PreviewResult {
  ok: boolean
  filePath?: string
  error?: string
}

export interface ResolveImageResult {
  ok: boolean
  dataUri?: string
  error?: string
}

export interface PageForgeApi {
  info(): Promise<AppInfo>
  openFile(): Promise<OpenFileResult>
  readFile(filePath: string): Promise<{ ok: boolean; content?: string; error?: string }>
  saveFile(filePath: string, content: string): Promise<{ ok: boolean; error?: string }>
  /** Mostra o diálogo "Salvar como" e devolve apenas o caminho escolhido (sem gravar). */
  chooseSavePath(defaultPath: string, kind?: SaveKind, suggestedName?: string): Promise<SaveFileResult>
  /** Lê uma imagem local (relativa a baseDir) ou baixa uma imagem http(s) e devolve como data URI. */
  resolveImage(src: string, baseDir?: string | null): Promise<ResolveImageResult>
  previewHtml(html: string, baseDir?: string | null): Promise<PreviewResult>
  openExternal(url: string): Promise<void>
  loadState(): Promise<unknown>
  saveState(state: unknown): Promise<void>
  onMenuCommand(callback: (command: string) => void): () => void
}
