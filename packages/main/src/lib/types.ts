export type DocumentType = 'pdf' | 'epub' | 'url'
export type Language = 'fa-IR' | 'en-US' | 'mixed'
export type TTSEngine = 'google' | 'azure' | 'openai'
export type ReaderTheme = 'light' | 'dark' | 'sepia'
export type SortBy = 'addedAt' | 'lastOpenedAt' | 'title'
export type SortDir = 'asc' | 'desc'

export interface Document {
  id: string
  title: string
  author: string | null
  type: DocumentType
  sourcePath: string
  storedPath: string | null
  language: Language
  addedAt: number
  lastOpenedAt: number | null
  readingPositionJson: string | null
}

export type ReadingPosition =
  | { type: 'pdf'; page: number; scrollTop: number }
  | { type: 'epub'; cfi: string }
  | { type: 'url'; scrollTop: number }

export interface TTSConfig {
  engine: TTSEngine
  language: 'fa-IR' | 'en-US'
  voiceId: string
  speed: number
  pitch: number
}

export interface AppSettings {
  tts: TTSConfig
  apiKeys: {
    google: string
    azure: string
    azureRegion: string
    openai: string
  }
  reader: {
    fontSize: number
    lineHeight: number
    theme: ReaderTheme
  }
}

export interface VoiceOption {
  id: string
  displayName: string
  language: string
  gender: 'MALE' | 'FEMALE' | 'NEUTRAL'
}

export interface TTSSynthesisRequest {
  text: string
  config: TTSConfig
}
