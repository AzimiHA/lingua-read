import { create } from 'zustand'
import type { Document, AppSettings, TTSConfig } from '../types/index.js'

interface AppStore {
  documents: Document[]
  currentDoc: Document | null
  settings: AppSettings | null
  selectedText: string
  isSpeaking: boolean

  setDocuments: (docs: Document[]) => void
  setCurrentDoc: (doc: Document | null) => void
  setSettings: (s: AppSettings) => void
  setSelectedText: (text: string) => void
  setIsSpeaking: (v: boolean) => void
  patchTTS: (patch: Partial<TTSConfig>) => void
}

export const useAppStore = create<AppStore>((set, get) => ({
  documents: [],
  currentDoc: null,
  settings: null,
  selectedText: '',
  isSpeaking: false,

  setDocuments: docs => set({ documents: docs }),
  setCurrentDoc: doc => set({ currentDoc: doc }),
  setSettings: settings => set({ settings }),
  setSelectedText: selectedText => set({ selectedText }),
  setIsSpeaking: isSpeaking => set({ isSpeaking }),
  patchTTS: patch => {
    const s = get().settings
    if (!s) return
    set({ settings: { ...s, tts: { ...s.tts, ...patch } } })
  },
}))
