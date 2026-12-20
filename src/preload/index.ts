import { contextBridge, ipcRenderer } from 'electron'
import type { PageForgeApi } from '../shared/api'

const api: PageForgeApi = {
  info: () => ipcRenderer.invoke('app:info'),
  openFile: () => ipcRenderer.invoke('file:open'),
  readFile: (filePath) => ipcRenderer.invoke('file:read', filePath),
  saveFile: (filePath, content) => ipcRenderer.invoke('file:save', filePath, content),
  chooseSavePath: (defaultPath, kind, suggestedName) =>
    ipcRenderer.invoke('file:chooseSavePath', defaultPath, kind, suggestedName),
  resolveImage: (src, baseDir) => ipcRenderer.invoke('export:resolveImage', src, baseDir),
  previewHtml: (html, baseDir) => ipcRenderer.invoke('preview:open', html, baseDir),
  openExternal: (url) => ipcRenderer.invoke('shell:openExternal', url),
  loadState: () => ipcRenderer.invoke('state:load'),
  saveState: (state) => ipcRenderer.invoke('state:save', state),
  onMenuCommand: (callback) => {
    const listener = (_event: unknown, command: string): void => callback(command)
    ipcRenderer.on('menu:command', listener)
    return () => ipcRenderer.removeListener('menu:command', listener)
  }
}

contextBridge.exposeInMainWorld('pageforge', api)
