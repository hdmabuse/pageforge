import { app, BrowserWindow, Menu, dialog, ipcMain, shell } from 'electron'
import { join, resolve, relative, sep, dirname } from 'node:path'
import { promises as fs } from 'node:fs'
import { pathToFileURL } from 'node:url'
import os from 'node:os'
import type { AppInfo, FolderResult, OpenFileResult, PreviewResult, SaveFileResult } from '../shared/api'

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
      title: 'Abrir documento HTML',
      properties: ['openFile'],
      filters: [
        { name: 'Páginas HTML', extensions: ['html', 'htm', 'xhtml', 'shtml'] },
        { name: 'Outros arquivos', extensions: ['php', 'asp', 'aspx', 'jsp', 'cfm', 'tpl', 'txt', 'xml', 'css', 'js'] },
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
    'file:saveAs',
    async (_event, defaultPath: string, content: string, suggestedName?: string): Promise<SaveFileResult> => {
      if (!mainWindow) return { canceled: true }
      const result = await dialog.showSaveDialog(mainWindow, {
        title: 'Salvar como',
        defaultPath: defaultPath || suggestedName || 'index.html',
        filters: [
          { name: 'Páginas HTML', extensions: ['html', 'htm'] },
          { name: 'Todos os arquivos', extensions: ['*'] }
        ]
      })
      if (result.canceled || !result.filePath) return { canceled: true }
      try {
        await fs.mkdir(dirname(result.filePath), { recursive: true })
        await fs.writeFile(result.filePath, content, 'utf8')
        return { canceled: false, filePath: result.filePath }
      } catch (err) {
        return { canceled: false, error: String(err) }
      }
    }
  )

  ipcMain.handle('site:openFolder', async (): Promise<FolderResult> => {
    if (!mainWindow) return { canceled: true }
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Escolher pasta do site',
      properties: ['openDirectory', 'createDirectory']
    })
    if (result.canceled || result.filePaths.length === 0) return { canceled: true }
    return { canceled: false, folder: result.filePaths[0] }
  })

  ipcMain.handle('site:listFiles', async (_event, folder: string) => {
    try {
      const files: string[] = []
      const skipped = new Set(['node_modules', '.git', '.svn', '.hg', '.idea', '.vscode', '__MACOSX'])
      const walk = async (dir: string, rel: string, depth: number): Promise<void> => {
        if (depth > 8) return
        const entries = await fs.readdir(dir, { withFileTypes: true })
        for (const entry of entries) {
          if (entry.name.startsWith('.') && entry.name !== '.htaccess') continue
          if (skipped.has(entry.name)) continue
          const childRel = rel ? `${rel}/${entry.name}` : entry.name
          if (entry.isDirectory()) await walk(join(dir, entry.name), childRel, depth + 1)
          else if (entry.isFile()) files.push(childRel)
        }
      }
      await walk(folder, '', 0)
      files.sort()
      return { ok: true, files: files.slice(0, 5000) }
    } catch (err) {
      return { ok: false, files: [], error: String(err) }
    }
  })

  ipcMain.handle('site:checkLinks', async (_event, folder: string, relPaths: string[]) => {
    const out: Record<string, boolean> = {}
    const root = resolve(folder)
    for (const rel of relPaths) {
      const clean = rel.split(/[?#]/)[0].replace(/^\/+/, '')
      const target = resolve(root, clean)
      const inside = target === root || (!relative(root, target).startsWith('..') && !relative(root, target).includes(`..${sep}`))
      if (!inside) {
        out[rel] = false
        continue
      }
      try {
        const stat = await fs.stat(target)
        out[rel] = stat.isFile()
      } catch {
        out[rel] = false
      }
    }
    return out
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
