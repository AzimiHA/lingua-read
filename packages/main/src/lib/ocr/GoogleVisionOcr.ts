import type { Language } from '../types.js'
import type { IOcrService } from './IOcrService.js'

function toLangHints(language: Language): string[] {
  switch (language) {
    case 'fa-IR': return ['fa']
    case 'en-US': return ['en']
    case 'mixed': return ['fa', 'en']
  }
}

export class GoogleVisionOcr implements IOcrService {
  constructor(private apiKey: string) {}

  async recognizePage(imageBase64: string, language: Language): Promise<{ markdown: string }> {
    const res = await fetch(
      `https://vision.googleapis.com/v1/images:annotate?key=${this.apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requests: [{
            image: { content: imageBase64 },
            features: [{ type: 'DOCUMENT_TEXT_DETECTION' }],
            imageContext: { languageHints: toLangHints(language) },
          }],
        }),
      }
    )
    if (!res.ok) throw new Error(`Google Vision error ${res.status}`)
    const json = await res.json() as any
    const text: string = json.responses?.[0]?.fullTextAnnotation?.text
      ?? json.responses?.[0]?.textAnnotations?.[0]?.description
      ?? ''
    return { markdown: text.trim() }
  }
}
