import type { AppModule } from '../AppModule.js'
import type { ModuleContext } from '../ModuleContext.js'
import { ipcMain, dialog, BrowserWindow } from 'electron'
import { initDb } from '../lib/database.js'
import { initSettings, getSettings, updateSettings, setApiKey, getDecryptedKey } from '../lib/settings.js'
import { listDocuments, getDocument, touchLastOpened, importFile, importUrl, deleteDocument, updateReadingPosition } from '../lib/library.js'
import { synthesize, listVoices } from '../lib/tts.js'
import type { SortBy, SortDir, ReadingPosition, TTSSynthesisRequest } from '../lib/types.js'

class IpcModule implements AppModule {
  async enable({ app }: ModuleContext): Promise<void> {
    await app.whenReady()

    initSettings(app.getPath('userData'))
    initDb(app)

    // ── Library ─────────────────────────────────────────────
    ipcMain.handle('library:list', (_e, { sortBy, sortDir }: { sortBy: SortBy; sortDir: SortDir }) =>
      listDocuments(sortBy, sortDir))

    ipcMain.handle('library:get', (_e, id: string) => {
      const doc = getDocument(id)
      if (doc) touchLastOpened(id)
      return doc
    })

    ipcMain.handle('library:import-file', async (_e, filePath: string) => importFile(filePath))

    ipcMain.handle('library:import-url', (_e, { url, title }: { url: string; title?: string }) =>
      importUrl(url, title))

    ipcMain.handle('library:delete', (_e, id: string) => deleteDocument(id))

    ipcMain.handle('library:update-position', (_e, { id, position }: { id: string; position: ReadingPosition }) =>
      updateReadingPosition(id, position))

    // ── Settings ─────────────────────────────────────────────
    ipcMain.handle('settings:get', () => getSettings())

    ipcMain.handle('settings:set', (_e, patch: Parameters<typeof updateSettings>[0]) =>
      updateSettings(patch))

    ipcMain.handle('settings:set-api-key', (_e, { engine, key, extra }: { engine: string; key: string; extra?: Record<string, string> }) =>
      setApiKey(engine, key, extra))

    // ── TTS ─────────────────────────────────────────────────
    ipcMain.handle('tts:synthesize', async (_e, req: TTSSynthesisRequest) => {
      const apiKey = getDecryptedKey(req.config.engine)
      if (!apiKey) throw new Error(`No API key for engine: ${req.config.engine}`)
      const settings = getSettings()
      const { buffer, mimeType } = await synthesize(req.config.engine, {
        text: req.text, voiceId: req.config.voiceId, language: req.config.language,
        speed: req.config.speed, pitch: req.config.pitch, apiKey,
        azureRegion: settings.apiKeys.azureRegion,
      })
      return { audioBuffer: buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength), mimeType }
    })

    ipcMain.handle('tts:list-voices', async (_e, { engine, language }: { engine: Parameters<typeof listVoices>[0]; language: string }) => {
      const apiKey = getDecryptedKey(engine)
      const settings = getSettings()
      return listVoices(engine, language, apiKey, settings.apiKeys.azureRegion)
    })

    // ── File dialog ──────────────────────────────────────────
    ipcMain.handle('file:open-dialog', async (_e, filters: Array<{ name: string; extensions: string[] }>) => {
      const win = BrowserWindow.getFocusedWindow()
      const result = await dialog.showOpenDialog(win!, { properties: ['openFile'], filters })
      return result.canceled ? null : result.filePaths[0]
    })

    // ── Read local file as bytes (renderer can't access file:// directly) ──
    ipcMain.handle('file:read', async (_e, filePath: string) => {
      const { readFileSync } = await import('node:fs')
      const nodeBuf = readFileSync(filePath)
      // Copy into a fresh ArrayBuffer — Node Buffers share backing store,
      // and Electron IPC transfers (neuters) the original
      const copy = new ArrayBuffer(nodeBuf.byteLength)
      new Uint8Array(copy).set(nodeBuf)
      return copy
    })
  }
}

export function createIpcModule(): IpcModule {
  return new IpcModule()
}
