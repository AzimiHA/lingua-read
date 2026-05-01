import type { Language } from '../types.js'
import type { IOcrService } from './IOcrService.js'

export class OpenAIOcr implements IOcrService {
  constructor(private apiKey: string) {}

  async recognizePage(imageBase64: string, _language: Language): Promise<{ markdown: string }> {
    const { default: OpenAI } = await import('openai')
    const client = new OpenAI({ apiKey: this.apiKey })

    const response = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{
        role: 'user',
        content: [
          {
            type: 'image_url',
            image_url: { url: `data:image/png;base64,${imageBase64}`, detail: 'high' },
          },
          {
            type: 'text',
            text: 'Extract all text from this image exactly as it appears. Preserve the original language, line breaks, and paragraph structure. Return only the extracted text with no commentary.',
          },
        ],
      }],
      max_tokens: 4096,
    })

    const text = response.choices[0]?.message?.content ?? ''
    return { markdown: text.trim() }
  }
}
