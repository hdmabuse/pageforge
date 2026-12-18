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

export interface FolderResult {
  canceled: boolean
  folder?: string
  error?: string
}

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

export interface PageForgeApi {
  info(): Promise<AppInfo>
  openFile(): Promise<OpenFileResult>
  readFile(filePath: string): Promise<{ ok: boolean; content?: string; error?: string }>
  saveFile(filePath: string, content: string): Promise<{ ok: boolean; error?: string }>
  saveFileAs(defaultPath: string, content: string, suggestedName?: string): Promise<SaveFileResult>
  openFolder(): Promise<FolderResult>
  listFiles(folder: string): Promise<{ ok: boolean; files: string[]; error?: string }>
  checkLocalLinks(folder: string, relPaths: string[]): Promise<Record<string, boolean>>
  previewHtml(html: string, baseDir?: string | null): Promise<PreviewResult>
  openExternal(url: string): Promise<void>
  loadState(): Promise<unknown>
  saveState(state: unknown): Promise<void>
  onMenuCommand(callback: (command: string) => void): () => void
}
