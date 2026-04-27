import * as exports from './index.js';
import {contextBridge, ipcRenderer} from 'electron';

// Existing pattern: expose each export with btoa-encoded key
const isExport = (key: string): key is keyof typeof exports => Object.hasOwn(exports, key);
for (const exportsKey in exports) {
  if (isExport(exportsKey)) {
    contextBridge.exposeInMainWorld(btoa(exportsKey), exports[exportsKey]);
  }
}

// Typed API for our app
contextBridge.exposeInMainWorld('electronAPI', {
  // Library
  listDocuments: (opts: {sortBy: string; sortDir: string}) => ipcRenderer.invoke('library:list', opts),
  getDocument: (id: string) => ipcRenderer.invoke('library:get', id),
  importFile: (filePath: string) => ipcRenderer.invoke('library:import-file', filePath),
  importUrl: (url: string, title?: string) => ipcRenderer.invoke('library:import-url', {url, title}),
  deleteDocument: (id: string) => ipcRenderer.invoke('library:delete', id),
  updatePosition: (id: string, position: unknown) => ipcRenderer.invoke('library:update-position', {id, position}),

  // Settings
  getSettings: () => ipcRenderer.invoke('settings:get'),
  updateSettings: (patch: unknown) => ipcRenderer.invoke('settings:set', patch),
  setApiKey: (engine: string, key: string, extra?: Record<string, string>) => ipcRenderer.invoke('settings:set-api-key', {engine, key, extra}),

  // TTS
  synthesize: (req: unknown, force?: boolean) => ipcRenderer.invoke('tts:synthesize', { ...(req as object), force }),
  listVoices: (engine: string, language: string) => ipcRenderer.invoke('tts:list-voices', {engine, language}),

  // File
  openFileDialog: (filters: Array<{name: string; extensions: string[]}>) => ipcRenderer.invoke('file:open-dialog', filters),
  readFile: (filePath: string) => ipcRenderer.invoke('file:read', filePath),

  // OCR
  ocrPage: (imageBase64: string, docId: string, page: number, language: string, engine: string, force?: boolean) =>
    ipcRenderer.invoke('ocr:process-page', { imageBase64, docId, page, language, engine, force }),
  ocrUpdateCache: (docId: string, page: number, markdown: string) =>
    ipcRenderer.invoke('ocr:update-cache', { docId, page, markdown }),

  // Webview selection events
  onWebviewSelection: (cb: (text: string) => void) => {
    const handler = (_e: Electron.IpcRendererEvent, text: string) => cb(text);
    ipcRenderer.on('webview:selection-changed', handler);
    return () => ipcRenderer.off('webview:selection-changed', handler);
  },
});

// Re-export for tests
export * from './index.js';
