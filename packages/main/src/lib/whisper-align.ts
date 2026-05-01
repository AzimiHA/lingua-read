import type { TtsWord } from './types.js'

export async function alignWithWhisper(
  audioBuffer: Buffer,
  text: string,
  apiKey: string,
  mimeType: string,
): Promise<TtsWord[]> {
  const { default: OpenAI } = await import('openai')
  const client = new OpenAI({ apiKey })

  const ext = mimeType.includes('mp3') || mimeType.includes('mpeg') ? 'mp3' : 'wav'
  // Copy into a plain ArrayBuffer so File constructor accepts it
  const ab = audioBuffer.buffer.slice(audioBuffer.byteOffset, audioBuffer.byteOffset + audioBuffer.byteLength) as ArrayBuffer
  const file = new File([ab], `audio.${ext}`, { type: mimeType })

  const response = await client.audio.transcriptions.create({
    file,
    model: 'whisper-1',
    response_format: 'verbose_json',
    timestamp_granularities: ['word'],
    // Prompt helps Whisper match the exact script rather than re-transcribing
    prompt: text.slice(0, 224),
  })

  const raw = (response as any).words as Array<{ word: string; start: number; end: number }> | undefined
  if (!raw?.length) return []

  return raw.map(w => ({
    word: w.word.trim(),
    startMs: Math.round(w.start * 1000),
    endMs: Math.round(w.end * 1000),
  }))
}
