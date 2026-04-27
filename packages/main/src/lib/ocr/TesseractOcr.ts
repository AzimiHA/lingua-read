import type { Language } from '../types.js'
import type { IOcrService } from './IOcrService.js'

function toLang(language: Language): string {
  switch (language) {
    case 'fa-IR': return 'fas'
    case 'en-US': return 'eng'
    case 'mixed': return 'fas+eng'
  }
}

const workers = new Map<string, any>()

export class TesseractOcr implements IOcrService {
  constructor(private cachePath: string) {}

  async recognizePage(imageBase64: string, language: Language): Promise<{ markdown: string }> {
    const lang = toLang(language)
    let worker = workers.get(lang)
    if (!worker) {
      const { createWorker } = await import('tesseract.js')
      worker = await createWorker(lang, 1, { cachePath: this.cachePath, logger: () => {} })
      workers.set(lang, worker)
    }
    const { data } = await worker.recognize(`data:image/png;base64,${imageBase64}`)
    return { markdown: (data.text as string).trim() }
  }
}
