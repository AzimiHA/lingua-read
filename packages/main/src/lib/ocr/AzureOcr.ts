import type { Language } from '../types.js'
import type { IOcrService } from './IOcrService.js'

export class AzureOcr implements IOcrService {
  constructor(private apiKey: string, private region: string) {}

  async recognizePage(imageBase64: string, _language: Language): Promise<{ markdown: string }> {
    const imageBytes = Buffer.from(imageBase64, 'base64')
    const endpoint = `https://${this.region}.api.cognitive.microsoft.com`

    const submitRes = await fetch(`${endpoint}/vision/v3.2/read/analyze`, {
      method: 'POST',
      headers: {
        'Ocp-Apim-Subscription-Key': this.apiKey,
        'Content-Type': 'application/octet-stream',
      },
      body: imageBytes,
    })
    if (!submitRes.ok) throw new Error(`Azure OCR submit failed: ${submitRes.status}`)

    const operationUrl = submitRes.headers.get('Operation-Location')
    if (!operationUrl) throw new Error('Azure OCR: no Operation-Location header')

    for (let i = 0; i < 30; i++) {
      await new Promise(r => setTimeout(r, 1000))
      const poll = await fetch(operationUrl, {
        headers: { 'Ocp-Apim-Subscription-Key': this.apiKey },
      })
      const result = await poll.json() as any
      if (result.status === 'succeeded') {
        const text: string = (result.analyzeResult?.readResults ?? [])
          .flatMap((p: any) => (p.lines ?? []).map((l: any) => l.text as string))
          .join('\n')
        return { markdown: text.trim() }
      }
      if (result.status === 'failed') throw new Error('Azure OCR failed')
    }
    throw new Error('Azure OCR timeout')
  }
}
