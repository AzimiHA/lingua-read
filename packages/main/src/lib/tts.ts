import type { TTSEngine, VoiceOption, TtsWord } from './types.js'
import { buildWavHeader } from './wav-slice.js'

export interface SynthesisOptions {
  text: string; voiceId: string; language: string
  speed: number; pitch: number; apiKey: string
  azureRegion?: string
  googleModel?: string
}

export interface SynthesisResult {
  buffer: Buffer
  mimeType: string
  words: TtsWord[] | null
}

export async function synthesize(engine: TTSEngine, opts: SynthesisOptions): Promise<SynthesisResult> {
  switch (engine) {
    case 'openai':  return synthesizeOpenAI(opts)
    case 'google':  return synthesizeGoogle(opts)
    case 'azure':   return synthesizeAzure(opts)
    case 'gemini':  return synthesizeGemini(opts)
    default: throw new Error(`Unknown engine: ${engine}`)
  }
}

export async function listVoices(engine: TTSEngine, language: string, apiKey: string, azureRegion?: string): Promise<VoiceOption[]> {
  switch (engine) {
    case 'openai': return [
      { id: 'alloy',   displayName: 'Alloy',   language: 'multilingual', gender: 'NEUTRAL' },
      { id: 'echo',    displayName: 'Echo',    language: 'multilingual', gender: 'MALE' },
      { id: 'fable',   displayName: 'Fable',   language: 'multilingual', gender: 'NEUTRAL' },
      { id: 'onyx',    displayName: 'Onyx',    language: 'multilingual', gender: 'MALE' },
      { id: 'nova',    displayName: 'Nova',    language: 'multilingual', gender: 'FEMALE' },
      { id: 'shimmer', displayName: 'Shimmer', language: 'multilingual', gender: 'FEMALE' },
    ]
    case 'google': return listGoogleVoices(language, apiKey)
    case 'azure':  return listAzureVoices(language, apiKey, azureRegion ?? 'eastus')
    case 'gemini': return listGeminiVoices()
    default: return []
  }
}

async function synthesizeOpenAI(opts: SynthesisOptions): Promise<SynthesisResult> {
  const OpenAI = (await import('openai')).default
  const client = new OpenAI({ apiKey: opts.apiKey })
  const res = await client.audio.speech.create({
    model: 'tts-1', input: opts.text,
    voice: opts.voiceId as 'alloy' | 'echo' | 'fable' | 'onyx' | 'nova' | 'shimmer',
    speed: Math.max(0.25, Math.min(4.0, opts.speed)),
  })
  return { buffer: Buffer.from(await res.arrayBuffer()), mimeType: 'audio/mpeg', words: null }
}

async function synthesizeGoogle(opts: SynthesisOptions): Promise<SynthesisResult> {
  const { TextToSpeechClient } = await import('@google-cloud/text-to-speech')
  const client = new TextToSpeechClient({ apiKey: opts.apiKey })

  // Use the explicit model from settings. Empty string means no model (Standard/WaveNet/Neural2).
  const model = opts.googleModel || undefined
  const useMarks = !model   // SSML marks only work without a model (Standard/WaveNet/Neural2)

  const tokens = opts.text.trim().split(/\s+/).filter(Boolean)
  const ssml = `<speak>${tokens.map((w, i) => `<mark name="${i}"/>${w}`).join(' ')}</speak>`

  const req: any = {
    input: useMarks ? { ssml } : { text: opts.text },
    voice: { languageCode: opts.language, name: opts.voiceId },
    audioConfig: { audioEncoding: 'LINEAR16', speakingRate: opts.speed, pitch: opts.pitch, sampleRateHertz: 24000 },
  }
  if (model)    req.model = model
  if (useMarks) req.enableTimePointing = [1]

  const [res] = await (client as any).synthesizeSpeech(req) as any

  let words: TtsWord[] | null = null
  if (useMarks) {
    const timepoints: Array<{ markName: string; timeSeconds: number }> = res.timepoints ?? []
    const built: TtsWord[] = timepoints.map((tp, i) => ({
      word: tokens[parseInt(tp.markName)] ?? '',
      startMs: tp.timeSeconds * 1000,
      endMs: (timepoints[i + 1]?.timeSeconds ?? tp.timeSeconds + 0.5) * 1000,
    })).filter(w => w.word)
    words = built.length ? built : null
  }

  const pcm = Buffer.from(res.audioContent as Uint8Array)
  return { buffer: buildWavHeader(pcm, 24000, 1, 16), mimeType: 'audio/wav', words }
}

async function synthesizeAzure(opts: SynthesisOptions): Promise<SynthesisResult> {
  const { SpeechConfig, SpeechSynthesizer, ResultReason } = await import('microsoft-cognitiveservices-speech-sdk')
  const config = SpeechConfig.fromSubscription(opts.apiKey, opts.azureRegion ?? 'eastus')
  config.speechSynthesisVoiceName = opts.voiceId

  const rateStr  = opts.speed >= 1 ? `+${Math.round((opts.speed - 1) * 100)}%` : `${Math.round((opts.speed - 1) * 100)}%`
  const pitchStr = opts.pitch >= 0 ? `+${opts.pitch}st` : `${opts.pitch}st`
  const ssml = `<speak version='1.0' xml:lang='${opts.language}'><voice name='${opts.voiceId}'><prosody rate='${rateStr}' pitch='${pitchStr}'>${opts.text}</prosody></voice></speak>`

  const words: TtsWord[] = []

  return new Promise((resolve, reject) => {
    // null audio config → capture to memory only (no speaker playback from main process)
    const synth = new SpeechSynthesizer(config, null as any)

    synth.wordBoundary = (_s: any, e: any) => {
      words.push({
        word:    e.text as string,
        startMs: (e.audioOffset as number) / 10000,
        endMs:   ((e.audioOffset as number) + (e.duration as number)) / 10000,
      })
    }

    synth.speakSsmlAsync(ssml, result => {
      synth.close()
      if (result.reason === ResultReason.SynthesizingAudioCompleted) {
        resolve({
          buffer:   Buffer.from(result.audioData),
          mimeType: 'audio/wav',
          words:    words.length ? words : null,
        })
      } else {
        reject(new Error(result.errorDetails))
      }
    }, err => { synth.close(); reject(new Error(String(err))) })
  })
}

async function listGoogleVoices(language: string, apiKey: string): Promise<VoiceOption[]> {
  try {
    const { TextToSpeechClient } = await import('@google-cloud/text-to-speech')
    const client = new TextToSpeechClient({ apiKey })
    // Fetch all voices (no language filter) so nothing is hidden
    const [res] = await client.listVoices({})
    const all = (res.voices ?? []).map(v => ({
      id: v.name ?? '', displayName: v.name ?? '',
      language: v.languageCodes?.[0] ?? language,
      gender: (v.ssmlGender === 'MALE' ? 'MALE' : v.ssmlGender === 'FEMALE' ? 'FEMALE' : 'NEUTRAL') as VoiceOption['gender'],
    }))
    // Put voices matching the selected language first, then everything else
    const lang = language.split('-')[0].toLowerCase()
    const matching = all.filter(v => v.language.toLowerCase().startsWith(lang))
    const rest = all.filter(v => !v.language.toLowerCase().startsWith(lang))
    return [...matching, ...rest]
  } catch (e) {
    console.error('Google listVoices failed:', e)
    return []
  }
}

async function synthesizeGemini(opts: SynthesisOptions): Promise<SynthesisResult> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${opts.apiKey}`
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: opts.text }] }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName: opts.voiceId } },
        },
      },
    }),
  })
  if (!res.ok) throw new Error(`Gemini TTS ${res.status}: ${await res.text()}`)
  const json = await res.json() as any
  const part = json.candidates?.[0]?.content?.parts?.[0]?.inlineData
  if (!part?.data) throw new Error('Gemini TTS: no audio in response')

  const raw = Buffer.from(part.data as string, 'base64')
  // Gemini returns audio/pcm (raw LINEAR16, 24 kHz mono) — wrap in WAV
  const buffer = (part.mimeType as string)?.includes('wav') ? raw : buildWavHeader(raw, 24000, 1, 16)
  return { buffer, mimeType: 'audio/wav', words: null }
}

function listGeminiVoices(): Promise<VoiceOption[]> {
  // Gemini TTS has no listVoices endpoint; all voices are multilingual
  const voices: Array<[string, VoiceOption['gender']]> = [
    ['Sulafat', 'FEMALE'], ['Zubenelgenubi', 'FEMALE'], ['Leda', 'FEMALE'],
    ['Aoede', 'FEMALE'],   ['Kore', 'FEMALE'],          ['Zephyr', 'FEMALE'],
    ['Callirrhoe', 'FEMALE'], ['Autonoe', 'FEMALE'],    ['Despina', 'FEMALE'],
    ['Erinome', 'FEMALE'], ['Gacrux', 'FEMALE'],        ['Vindemiatrix', 'FEMALE'],
    ['Sadachbia', 'FEMALE'],
    ['Puck', 'MALE'],      ['Charon', 'MALE'],          ['Fenrir', 'MALE'],
    ['Orus', 'MALE'],      ['Algieba', 'MALE'],         ['Rasalgethi', 'MALE'],
    ['Achernar', 'MALE'],  ['Alnilam', 'MALE'],         ['Schedar', 'MALE'],
    ['Achird', 'MALE'],    ['Sadaltager', 'MALE'],      ['Iapetus', 'MALE'],
    ['Umbriel', 'MALE'],   ['Algenib', 'MALE'],         ['Laomedeia', 'MALE'],
    ['Pulcherrima', 'NEUTRAL'], ['Enceladus', 'NEUTRAL'],
  ]
  return Promise.resolve(
    voices.map(([name, gender]) => ({ id: name, displayName: name, language: 'multilingual', gender }))
  )
}

async function listAzureVoices(language: string, apiKey: string, region: string): Promise<VoiceOption[]> {
  try {
    const res = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/voices/list`, {
      headers: { 'Ocp-Apim-Subscription-Key': apiKey },
    })
    if (!res.ok) return []
    const voices = await res.json() as Array<{ ShortName: string; DisplayName: string; Locale: string; Gender: string }>
    const lang = language.split('-')[0]
    return voices
      .filter(v => !language || v.Locale.startsWith(lang))
      .map(v => ({
        id: v.ShortName, displayName: v.DisplayName, language: v.Locale,
        gender: (v.Gender === 'Male' ? 'MALE' : v.Gender === 'Female' ? 'FEMALE' : 'NEUTRAL') as VoiceOption['gender'],
      }))
  } catch { return [] }
}
