export type DocumentType = 'pdf' | 'epub' | 'url'
export type Language = 'fa-IR' | 'en-US' | 'mixed'
export type TTSEngine = 'google' | 'azure' | 'openai' | 'gemini'
export type OCREngine = 'tesseract' | 'google' | 'azure' | 'openai'
export type ReaderTheme = 'light' | 'dark' | 'sepia'
export type SortBy = 'addedAt' | 'lastOpenedAt' | 'title'
export type SortDir = 'asc' | 'desc'
export type TtsCacheStatus = 'exact' | 'sliced' | 'new'

export interface TtsWord {
  word: string
  startMs: number
  endMs: number
}

export interface Document {
  id: string; title: string; author: string | null; type: DocumentType
  sourcePath: string; storedPath: string | null; language: Language
  addedAt: number; lastOpenedAt: number | null; readingPositionJson: string | null
}

export type ReadingPosition =
  | { type: 'pdf'; page: number; scrollTop: number }
  | { type: 'epub'; cfi: string }
  | { type: 'url'; scrollTop: number }

export interface TTSConfig {
  engine: TTSEngine; language: 'fa-IR' | 'en-US'
  voiceId: string; speed: number; pitch: number
  googleModel?: string
}

export interface AppSettings {
  tts: TTSConfig
  ocr: { engine: OCREngine }
  whisperAlignment: boolean
  apiKeys: { google: string; azure: string; azureRegion: string; openai: string }
  reader: { fontSize: number; lineHeight: number; theme: ReaderTheme }
}

export interface VoiceOption {
  id: string; displayName: string; language: string
  gender: 'MALE' | 'FEMALE' | 'NEUTRAL'
}

export interface TTSSynthesisRequest { text: string; config: TTSConfig }

export interface TTSSynthesisResult {
  audioBuffer: ArrayBuffer
  mimeType: string
  words: TtsWord[] | null
  cacheStatus: TtsCacheStatus
}

// window.electronAPI type
export interface ElectronAPI {
  listDocuments: (opts: { sortBy: SortBy; sortDir: SortDir }) => Promise<Document[]>
  getDocument: (id: string) => Promise<Document | null>
  importFile: (filePath: string) => Promise<Document>
  importUrl: (url: string, title?: string) => Promise<Document>
  deleteDocument: (id: string) => Promise<void>
  updatePosition: (id: string, position: ReadingPosition) => Promise<void>
  getSettings: () => Promise<AppSettings>
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>
  setApiKey: (engine: string, key: string, extra?: Record<string, string>) => Promise<void>
  synthesize: (req: TTSSynthesisRequest, force?: boolean) => Promise<TTSSynthesisResult>
  listVoices: (engine: TTSEngine, language: string) => Promise<VoiceOption[]>
  openFileDialog: (filters: Array<{ name: string; extensions: string[] }>) => Promise<string | null>
  readFile: (filePath: string) => Promise<ArrayBuffer>
  ocrPage: (imageBase64: string, docId: string, page: number, language: Language, engine: OCREngine, force?: boolean) => Promise<{ markdown: string }>
  ocrUpdateCache: (docId: string, page: number, markdown: string) => Promise<void>
  onWebviewSelection: (cb: (text: string) => void) => () => void
}

declare global {
  interface Window { electronAPI: ElectronAPI }
}
