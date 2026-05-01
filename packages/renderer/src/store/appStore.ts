import { create } from 'zustand'
import type { Document, AppSettings, TTSConfig, TtsCacheStatus } from '../types/index.js'

export interface Toast {
  id: string
  message: string
  type: 'error' | 'warning' | 'info'
}

interface AppStore {
  documents: Document[]
  currentDoc: Document | null
  settings: AppSettings | null
  selectedText: string
  isSpeaking: boolean
  isLoading: boolean
  isPaused: boolean
  audioDuration: number
  audioProgress: number
  currentWordIndex: number
  selectionWordOffset: number
  ttsSource: TtsCacheStatus | null
  toasts: Toast[]

  setDocuments: (docs: Document[]) => void
  setCurrentDoc: (doc: Document | null) => void
  setSettings: (s: AppSettings) => void
  setSelectedText: (text: string) => void
  setIsSpeaking: (v: boolean) => void
  setIsLoading: (v: boolean) => void
  setIsPaused: (v: boolean) => void
  setAudio: (duration: number, progress: number) => void
  setCurrentWordIndex: (i: number) => void
  setSelectionWordOffset: (n: number) => void
  setTtsSource: (s: TtsCacheStatus | null) => void
  addToast: (message: string, type?: Toast['type']) => void
  removeToast: (id: string) => void
  patchTTS: (patch: Partial<TTSConfig>) => void
}

export const useAppStore = create<AppStore>((set, get) => ({
  documents: [],
  currentDoc: null,
  settings: null,
  selectedText: '',
  isSpeaking: false,
  isLoading: false,
  isPaused: false,
  audioDuration: 0,
  audioProgress: 0,
  currentWordIndex: -1,
  selectionWordOffset: 0,
  ttsSource: null,
  toasts: [],

  setDocuments: docs => set({ documents: docs }),
  setCurrentDoc: doc => set({ currentDoc: doc }),
  setSettings: settings => set({ settings }),
  setSelectedText: selectedText => set({ selectedText }),
  setIsSpeaking: isSpeaking => set({ isSpeaking }),
  setIsLoading: isLoading => set({ isLoading }),
  setIsPaused: isPaused => set({ isPaused }),
  setAudio: (audioDuration, audioProgress) => set({ audioDuration, audioProgress }),
  setCurrentWordIndex: currentWordIndex => set({ currentWordIndex }),
  setSelectionWordOffset: selectionWordOffset => set({ selectionWordOffset }),
  setTtsSource: ttsSource => set({ ttsSource }),
  addToast: (message, type = 'error') => {
    const id = Math.random().toString(36).slice(2)
    set(s => ({ toasts: [...s.toasts, { id, message, type }] }))
    setTimeout(() => set(s => ({ toasts: s.toasts.filter(t => t.id !== id) })), 5000)
  },
  removeToast: id => set(s => ({ toasts: s.toasts.filter(t => t.id !== id) })),
  patchTTS: patch => {
    const s = get().settings
    if (!s) return
    set({ settings: { ...s, tts: { ...s.tts, ...patch } } })
  },
}))
