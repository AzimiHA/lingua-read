import type { TTSEngine, VoiceOption } from './types.js'

export interface SynthesisOptions {
  text: string; voiceId: string; language: string
  speed: number; pitch: number; apiKey: string
  azureRegion?: string
}

export async function synthesize(engine: TTSEngine, opts: SynthesisOptions): Promise<{ buffer: Buffer; mimeType: string }> {
  switch (engine) {
    case 'openai': return synthesizeOpenAI(opts)
    case 'google': return synthesizeGoogle(opts)
    case 'azure':  return synthesizeAzure(opts)
    default: throw new Error(`Unknown engine: ${engine}`)
  }
}

export async function listVoices(engine: TTSEngine, language: string, apiKey: string, azureRegion?: string): Promise<VoiceOption[]> {
  switch (engine) {
    case 'openai': return [
      { id: 'alloy', displayName: 'Alloy', language: 'multilingual', gender: 'NEUTRAL' },
      { id: 'echo', displayName: 'Echo', language: 'multilingual', gender: 'MALE' },
      { id: 'fable', displayName: 'Fable', language: 'multilingual', gender: 'NEUTRAL' },
      { id: 'onyx', displayName: 'Onyx', language: 'multilingual', gender: 'MALE' },
      { id: 'nova', displayName: 'Nova', language: 'multilingual', gender: 'FEMALE' },
      { id: 'shimmer', displayName: 'Shimmer', language: 'multilingual', gender: 'FEMALE' },
    ]
    case 'google': return listGoogleVoices(language, apiKey)
    case 'azure':  return listAzureVoices(language, apiKey, azureRegion ?? 'eastus')
    default: return []
  }
}

async function synthesizeOpenAI(opts: SynthesisOptions): Promise<{ buffer: Buffer; mimeType: string }> {
  const OpenAI = (await import('openai')).default
  const client = new OpenAI({ apiKey: opts.apiKey })
  const res = await client.audio.speech.create({
    model: 'tts-1', input: opts.text,
    voice: opts.voiceId as 'alloy' | 'echo' | 'fable' | 'onyx' | 'nova' | 'shimmer',
    speed: Math.max(0.25, Math.min(4.0, opts.speed)),
  })
  return { buffer: Buffer.from(await res.arrayBuffer()), mimeType: 'audio/mpeg' }
}

async function synthesizeGoogle(opts: SynthesisOptions): Promise<{ buffer: Buffer; mimeType: string }> {
  const { TextToSpeechClient } = await import('@google-cloud/text-to-speech')
  const client = new TextToSpeechClient({ apiKey: opts.apiKey })
  const [res] = await client.synthesizeSpeech({
    input: { text: opts.text },
    voice: { languageCode: opts.language, name: opts.voiceId },
    audioConfig: { audioEncoding: 'MP3', speakingRate: opts.speed, pitch: opts.pitch },
  })
  return { buffer: Buffer.from(res.audioContent as Uint8Array), mimeType: 'audio/mpeg' }
}

async function synthesizeAzure(opts: SynthesisOptions): Promise<{ buffer: Buffer; mimeType: string }> {
  const { SpeechConfig, SpeechSynthesizer, AudioConfig, ResultReason } = await import('microsoft-cognitiveservices-speech-sdk')
  const config = SpeechConfig.fromSubscription(opts.apiKey, opts.azureRegion ?? 'eastus')
  config.speechSynthesisVoiceName = opts.voiceId
  const rateStr = opts.speed >= 1 ? `+${Math.round((opts.speed - 1) * 100)}%` : `${Math.round((opts.speed - 1) * 100)}%`
  const pitchStr = opts.pitch >= 0 ? `+${opts.pitch}st` : `${opts.pitch}st`
  const ssml = `<speak version='1.0' xml:lang='${opts.language}'><voice name='${opts.voiceId}'><prosody rate='${rateStr}' pitch='${pitchStr}'>${opts.text}</prosody></voice></speak>`
  return new Promise((resolve, reject) => {
    const synth = new SpeechSynthesizer(config, AudioConfig.fromDefaultSpeakerOutput())
    synth.speakSsmlAsync(ssml, result => {
      synth.close()
      if (result.reason === ResultReason.SynthesizingAudioCompleted) resolve({ buffer: Buffer.from(result.audioData), mimeType: 'audio/wav' })
      else reject(new Error(result.errorDetails))
    }, err => { synth.close(); reject(new Error(String(err))) })
  })
}

async function listGoogleVoices(language: string, apiKey: string): Promise<VoiceOption[]> {
  try {
    const { TextToSpeechClient } = await import('@google-cloud/text-to-speech')
    const client = new TextToSpeechClient({ apiKey })
    const [res] = await client.listVoices({ languageCode: language })
    return (res.voices ?? []).map(v => ({ id: v.name ?? '', displayName: v.name ?? '', language: v.languageCodes?.[0] ?? language, gender: (v.ssmlGender === 'MALE' ? 'MALE' : v.ssmlGender === 'FEMALE' ? 'FEMALE' : 'NEUTRAL') as VoiceOption['gender'] }))
  } catch { return [] }
}

async function listAzureVoices(language: string, apiKey: string, region: string): Promise<VoiceOption[]> {
  try {
    const res = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/voices/list`, { headers: { 'Ocp-Apim-Subscription-Key': apiKey } })
    if (!res.ok) return []
    const voices = await res.json() as Array<{ ShortName: string; DisplayName: string; Locale: string; Gender: string }>
    const lang = language.split('-')[0]
    return voices.filter(v => !language || v.Locale.startsWith(lang)).map(v => ({ id: v.ShortName, displayName: v.DisplayName, language: v.Locale, gender: (v.Gender === 'Male' ? 'MALE' : v.Gender === 'Female' ? 'FEMALE' : 'NEUTRAL') as VoiceOption['gender'] }))
  } catch { return [] }
}
