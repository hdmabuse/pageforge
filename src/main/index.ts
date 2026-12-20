import { app, BrowserWindow, Menu, dialog, ipcMain, shell } from 'electron'
import { join, dirname, resolve, extname, isAbsolute } from 'node:path'
import { promises as fs } from 'node:fs'
import { pathToFileURL, fileURLToPath } from 'node:url'
import os from 'node:os'
import type {
  AppInfo,
  OpenFileResult,
  PreviewResult,
  ResolveImageResult,
  SaveFileResult,
  SaveKind
} from '../shared/api'

const isDev = !app.isPackaged
let mainWindow: BrowserWindow | null = null

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1480,
    height: 940,
    minWidth: 1120,
    minHeight: 720,
    show: false,
    backgroundColor: '#14161b',
    title: 'PageForge',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: false,
      spellcheck: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  // Links externos abrem no navegador padrão; a janela do app nunca navega para fora.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  mainWindow.webContents.on('will-navigate', (event, url) => {
    const devUrl = process.env['ELECTRON_RENDERER_URL']
    if (devUrl && url.startsWith(devUrl)) return
    if (url.startsWith('file://')) return
    event.preventDefault()
    if (/^https?:\/\//i.test(url)) void shell.openExternal(url)
  })

  if (isDev && process.env['ELECTRON_RENDERER_URL']) {
    void mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    void mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

// ---------------------------------------------------------------------------
// Imagens para exportação em HTML único (data URIs)
// ---------------------------------------------------------------------------
const IMAGE_MIME: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.jpe': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.bmp': 'image/bmp',
  '.ico': 'image/x-icon',
  '.avif': 'image/avif',
  '.apng': 'image/apng',
  '.tif': 'image/tiff',
  '.tiff': 'image/tiff'
}
const MAX_LOCAL_IMAGE_BYTES = 25 * 1024 * 1024
const MAX_REMOTE_IMAGE_BYTES = 15 * 1024 * 1024

/**
 * Resolve uma imagem referenciada no documento e devolve um data URI:
 *  - `http(s)://…`: baixa (limite de 15 MB, timeout de 15 s);
 *  - `file://…`, caminho absoluto ou relativo a `baseDir` (pasta do documento salvo):
 *    lê do disco (limite de 25 MB).
 */
async function resolveImageToDataUri(src: string, baseDir?: string | null): Promise<ResolveImageResult> {
  const value = (src ?? '').trim()
  if (!value) return { ok: false, error: 'Origem vazia.' }
  if (/^data:/i.test(value)) return { ok: true, dataUri: value }

  try {
    if (/^https?:\/\//i.test(value)) {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 15000)
      try {
        const response = await fetch(value, {
          redirect: 'follow',
          signal: controller.signal,
          headers: {
            Accept: 'image/avif,image/webp,image/png,image/jpeg,image/*,*/*;q=0.8',
            'User-Agent': 'PageForge/0.2'
          }
        })
        if (!response.ok) return { ok: false, error: `HTTP ${response.status}` }
        const declared = Number(response.headers.get('content-length') ?? '0')
        if (Number.isFinite(declared) && declared > MAX_REMOTE_IMAGE_BYTES) {
          return { ok: false, error: 'Imagem remota grande demais (limite de 15 MB).' }
        }
        const buffer = Buffer.from(await response.arrayBuffer())
        if (buffer.byteLength > MAX_REMOTE_IMAGE_BYTES) {
          return { ok: false, error: 'Imagem remota grande demais (limite de 15 MB).' }
        }
        const headerType = (response.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase()
        let urlExt = ''
        try {
          urlExt = extname(new URL(value).pathname).toLowerCase()
        } catch {
          urlExt = ''
        }
        const mime = headerType.startsWith('image/') ? headerType : (IMAGE_MIME[urlExt] ?? '')
        if (!mime) return { ok: false, error: 'O conteúdo remoto não parece ser uma imagem.' }
        return { ok: true, dataUri: `data:${mime};base64,${buffer.toString('base64')}` }
      } finally {
        clearTimeout(timer)
      }
    }

    // Arquivo local.
    let localPath = value
    if (/^file:\/\//i.test(localPath)) {
      localPath = fileURLToPath(localPath)
    } else {
      localPath = localPath.split('#')[0].split('?')[0]
      try {
        localPath = decodeURIComponent(localPath)
      } catch {
        /* mantém o caminho como está */
      }
    }
    let target: string
    if (isAbsolute(localPath)) target = localPath
    else if (baseDir) target = resolve(baseDir, localPath)
    else return { ok: false, error: 'Imagem com caminho relativo: salve o documento antes de exportar.' }

    const stat = await fs.stat(target)
    if (!stat.isFile()) return { ok: false, error: 'O caminho não é um arquivo.' }
    if (stat.size > MAX_LOCAL_IMAGE_BYTES) {
      return { ok: false, error: 'Imagem local grande demais (limite de 25 MB).' }
    }
    const mime = IMAGE_MIME[extname(target).toLowerCase()]
    if (!mime) return { ok: false, error: `Extensão de imagem não reconhecida: ${extname(target) || '(sem extensão)'}` }
    const buffer = await fs.readFile(target)
    return { ok: true, dataUri: `data:${mime};base64,${buffer.toString('base64')}` }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return { ok: false, error: message }
  }
}

function registerIpc(): void {
  ipcMain.handle('app:info', (): AppInfo => {
    return {
      version: app.getVersion(),
      platform: process.platform,
      electron: process.versions.electron,
      chrome: process.versions.chrome,
      node: process.versions.node,
      userData: app.getPath('userData'),
      home: app.getPath('home'),
      tmp: app.getPath('temp')
    }
  })

  ipcMain.handle('file:open', async (): Promise<OpenFileResult> => {
    if (!mainWindow) return { canceled: true }
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Abrir documento (HTML ou Markdown)',
      properties: ['openFile'],
      filters: [
        { name: 'Páginas HTML e Markdown', extensions: ['html', 'htm', 'xhtml', 'md', 'markdown', 'mdown', 'mkd'] },
        { name: 'Páginas HTML', extensions: ['html', 'htm', 'xhtml'] },
        { name: 'Markdown', extensions: ['md', 'markdown', 'mdown', 'mkd'] },
        { name: 'Todos os arquivos', extensions: ['*'] }
      ]
    })
    if (result.canceled || result.filePaths.length === 0) return { canceled: true }
    try {
      const content = await fs.readFile(result.filePaths[0], 'utf8')
      return { canceled: false, filePath: result.filePaths[0], content }
    } catch (err) {
      return { canceled: false, error: String(err) }
    }
  })

  ipcMain.handle('file:read', async (_event, filePath: string) => {
    try {
      const content = await fs.readFile(filePath, 'utf8')
      return { ok: true, content }
    } catch (err) {
      return { ok: false, error: String(err) }
    }
  })

  ipcMain.handle('file:save', async (_event, filePath: string, content: string) => {
    try {
      await fs.mkdir(dirname(filePath), { recursive: true })
      await fs.writeFile(filePath, content, 'utf8')
      return { ok: true }
    } catch (err) {
      return { ok: false, error: String(err) }
    }
  })

  ipcMain.handle(
    'file:chooseSavePath',
    async (_event, defaultPath: string, kind: SaveKind = 'html', suggestedName?: string): Promise<SaveFileResult> => {
      if (!mainWindow) return { canceled: true }
      const isMarkdown = kind === 'markdown'
      const result = await dialog.showSaveDialog(mainWindow, {
        title: isMarkdown ? 'Salvar como Markdown' : 'Salvar como HTML',
        defaultPath: defaultPath || suggestedName || (isMarkdown ? 'documento.md' : 'index.html'),
        filters: isMarkdown
          ? [
              { name: 'Markdown', extensions: ['md', 'markdown'] },
              { name: 'Todos os arquivos', extensions: ['*'] }
            ]
          : [
              { name: 'Páginas HTML', extensions: ['html', 'htm'] },
              { name: 'Todos os arquivos', extensions: ['*'] }
            ]
      })
      if (result.canceled || !result.filePath) return { canceled: true }
      return { canceled: false, filePath: result.filePath }
    }
  )

  ipcMain.handle('export:resolveImage', async (_event, src: string, baseDir?: string | null) => {
    return resolveImageToDataUri(src, baseDir)
  })

  ipcMain.handle('preview:open', async (_event, html: string, baseDir?: string | null): Promise<PreviewResult> => {
    try {
      const dir = join(os.tmpdir(), 'pageforge-preview')
      await fs.mkdir(dir, { recursive: true })
      let doc = html
      if (baseDir) {
        const baseHref = `${pathToFileURL(baseDir).href.replace(/\/?$/, '/')}`
        const baseTag = `<base href="${baseHref}">`
        if (/<head[^>]*>/i.test(doc)) doc = doc.replace(/<head[^>]*>/i, (m) => `${m}\n${baseTag}`)
        else doc = `${baseTag}\n${doc}`
      }
      const filePath = join(dir, `preview-${Date.now()}.html`)
      await fs.writeFile(filePath, doc, 'utf8')
      const error = await shell.openPath(filePath)
      if (error) return { ok: false, filePath, error }
      return { ok: true, filePath }
    } catch (err) {
      return { ok: false, error: String(err) }
    }
  })

  ipcMain.handle('shell:openExternal', async (_event, url: string) => {
    if (/^https?:\/\//i.test(url)) await shell.openExternal(url)
  })

  ipcMain.handle('state:load', async () => {
    try {
      const file = join(app.getPath('userData'), 'session-state.json')
      const raw = await fs.readFile(file, 'utf8')
      return JSON.parse(raw)
    } catch {
      return null
    }
  })

  ipcMain.handle('state:save', async (_event, state: unknown) => {
    try {
      const file = join(app.getPath('userData'), 'session-state.json')
      await fs.mkdir(dirname(file), { recursive: true })
      await fs.writeFile(file, JSON.stringify(state), 'utf8')
    } catch {
      /* persistência de sessão é best-effort */
    }
  })
}

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })

  app.whenReady().then(() => {
    app.setAppUserModelId('com.pageforge.app')
    if (process.platform === 'darwin') {
      Menu.setApplicationMenu(
        Menu.buildFromTemplate([
          { role: 'appMenu' },
          { role: 'editMenu' },
          { role: 'windowMenu' }
        ])
      )
    } else {
      Menu.setApplicationMenu(null)
    }
    registerIpc()
    createWindow()
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })
}
