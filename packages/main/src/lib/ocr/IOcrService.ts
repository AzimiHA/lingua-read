import type { Language } from '../types.js'

export interface IOcrService {
  recognizePage(imageBase64: string, language: Language): Promise<{ markdown: string }>
}
