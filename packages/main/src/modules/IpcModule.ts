import type { AppModule } from '../AppModule.js'
import type { ModuleContext } from '../ModuleContext.js'
import { ipcMain, dialog, BrowserWindow } from 'electron'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { initDb, getDb } from '../lib/database.js'
import { initSettings, getSettings, updateSettings, setApiKey, getDecryptedKey } from '../lib/settings.js'
import { listDocuments, getDocument, touchLastOpened, importFile, importUrl, deleteDocument, updateReadingPosition } from '../lib/library.js'
import { synthesize, listVoices } from '../lib/tts.js'
import { sliceWav } from '../lib/wav-slice.js'
import { alignWithWhisper } from '../lib/whisper-align.js'
import { createOcrService } from '../lib/ocr/OcrFactory.js'
import type { SortBy, SortDir, ReadingPosition, TTSSynthesisRequest, TtsWord, Language } from '../lib/types.js'

function sha256(data: string): string {
  return createHash('sha256').update(data).digest('hex')
}

function toArrayBuffer(buf: Buffer): ArrayBuffer {
  const ab = new ArrayBuffer(buf.byteLength)
  new Uint8Array(ab).set(buf)
  return ab
}

function findContiguousSubsequence(haystack: string[], needle: string[]): number {
  if (needle.length === 0 || needle.length > haystack.length) return -1
  outer: for (let i = 0; i <= haystack.length - needle.length; i++) {
    for (let j = 0; j < needle.length; j++) {
      if (haystack[i + j].toLowerCase() !== needle[j].toLowerCase()) continue outer
    }
    return i
  }
  return -1
}

class IpcModule implements AppModule {
  async enable({ app }: ModuleContext): Promise<void> {
    await app.whenReady()

    initSettings(app.getPath('userData'))
    initDb(app)

    const tessDataPath = path.join(app.getPath('userData'), 'tessdata')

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
      // Gemini shares the Google API key
      const keyName = req.config.engine === 'gemini' ? 'google' : req.config.engine
      const apiKey = getDecryptedKey(keyName)
      if (!apiKey) throw new Error(`No API key for engine: ${req.config.engine}`)
      const settings = getSettings()
      const db = getDb()
      const hash = sha256(req.text + req.config.engine + req.config.voiceId)

      if (!req.force) {
        // 1. Exact cache hit
        const exact = db.prepare('SELECT audio_blob, mime_type, words_json FROM tts_cache WHERE hash=?').get(hash) as any
        if (exact) {
          const buf = exact.audio_blob as Buffer
          return {
            audioBuffer: toArrayBuffer(buf),
            mimeType: exact.mime_type as string,
            words: exact.words_json ? JSON.parse(exact.words_json) as TtsWord[] : null,
            cacheStatus: 'exact',
          }
        }

        // 2. Subset slice (WAV engines with word timing only)
        if (req.config.engine !== 'openai') {
          const selWords = req.text.trim().split(/\s+/).filter(Boolean)
          const candidates = db.prepare(
            'SELECT audio_blob, mime_type, words_json FROM tts_cache WHERE engine=? AND voice_id=? AND words_json IS NOT NULL'
          ).all(req.config.engine, req.config.voiceId) as any[]

          for (const c of candidates) {
            const cWords: TtsWord[] = JSON.parse(c.words_json)
            const idx = findContiguousSubsequence(cWords.map(w => w.word), selWords)
            if (idx >= 0) {
              const startMs = cWords[idx].startMs
              const endMs   = cWords[idx + selWords.length - 1].endMs
              const sliced  = sliceWav(c.audio_blob as Buffer, startMs, endMs)
              const slicedWords = cWords.slice(idx, idx + selWords.length).map(w => ({
                word: w.word,
                startMs: w.startMs - startMs,
                endMs:   w.endMs   - startMs,
              }))
              return {
                audioBuffer: toArrayBuffer(sliced),
                mimeType: c.mime_type as string,
                words: slicedWords,
                cacheStatus: 'sliced',
              }
            }
          }
        }
      }

      // 3. Synthesize fresh
      const { buffer, mimeType, words: nativeWords } = await synthesize(req.config.engine, {
        text: req.text, voiceId: req.config.voiceId, language: req.config.language,
        speed: req.config.speed, pitch: req.config.pitch, apiKey,
        azureRegion: settings.apiKeys.azureRegion,
        googleModel: req.config.googleModel,
      })

      // Whisper alignment: run if enabled and the engine didn't provide native timestamps
      let words = nativeWords
      if (!words && settings.whisperAlignment) {
        const openaiKey = getDecryptedKey('openai')
        if (openaiKey) {
          try {
            words = await alignWithWhisper(buffer, req.text, openaiKey, mimeType)
          } catch (e) {
            console.error('Whisper alignment failed:', e)
          }
        }
      }

      db.prepare(
        'INSERT OR REPLACE INTO tts_cache (hash,text,engine,voice_id,audio_blob,mime_type,words_json,created_at) VALUES (?,?,?,?,?,?,?,?)'
      ).run(hash, req.text, req.config.engine, req.config.voiceId, buffer, mimeType,
        words ? JSON.stringify(words) : null, Date.now())

      return {
        audioBuffer: toArrayBuffer(buffer),
        mimeType,
        words,
        cacheStatus: 'new',
      }
    })

    ipcMain.handle('tts:list-voices', async (_e, { engine, language }: { engine: Parameters<typeof listVoices>[0]; language: string }) => {
      const apiKey = getDecryptedKey(engine)
      const settings = getSettings()
      return listVoices(engine, language, apiKey, settings.apiKeys.azureRegion)
    })

    // ── OCR ─────────────────────────────────────────────────
    ipcMain.handle('ocr:process-page', async (_e, {
      imageBase64, docId, page, language, engine, force,
    }: { imageBase64: string; docId: string; page: number; language: Language; engine: string; force?: boolean }) => {
      const db = getDb()

      if (!force) {
        const cached = db.prepare('SELECT markdown FROM ocr_cache WHERE doc_id=? AND page=?').get(docId, page) as any
        if (cached) return { markdown: cached.markdown as string }
      }

      const settings = getSettings()
      const apiKey = getDecryptedKey(engine === 'tesseract' ? '' : engine)
      const svc = createOcrService(engine as any, apiKey, settings, tessDataPath)
      const { markdown } = await svc.recognizePage(imageBase64, language as Language)

      db.prepare(
        'INSERT OR REPLACE INTO ocr_cache (doc_id, page, lang, markdown, created_at) VALUES (?,?,?,?,?)'
      ).run(docId, page, language, markdown, Date.now())

      return { markdown }
    })

    ipcMain.handle('ocr:update-cache', (_e, { docId, page, markdown }: { docId: string; page: number; markdown: string }) => {
      const db = getDb()
      db.prepare(
        'INSERT OR REPLACE INTO ocr_cache (doc_id, page, lang, markdown, created_at) VALUES (?, ?, (SELECT lang FROM ocr_cache WHERE doc_id=? AND page=?), ?, ?)'
      ).run(docId, page, docId, page, markdown, Date.now())
    })

    // ── File dialog ──────────────────────────────────────────
    ipcMain.handle('file:open-dialog', async (_e, filters: Array<{ name: string; extensions: string[] }>) => {
      const win = BrowserWindow.getFocusedWindow()
      const result = await dialog.showOpenDialog(win!, { properties: ['openFile'], filters })
      return result.canceled ? null : result.filePaths[0]
    })

    // ── Read local file as bytes ─────────────────────────────
    ipcMain.handle('file:read', async (_e, filePath: string) => {
      const { readFileSync } = await import('node:fs')
      const nodeBuf = readFileSync(filePath)
      const copy = new ArrayBuffer(nodeBuf.byteLength)
      new Uint8Array(copy).set(nodeBuf)
      return copy
    })
  }
}

export function createIpcModule(): IpcModule {
  return new IpcModule()
}
