import { useCallback, useRef } from 'react'
import { useAppStore } from '../store/appStore.js'

export function useTTS() {
  const settings = useAppStore(s => s.settings)
  const setIsSpeaking = useAppStore(s => s.setIsSpeaking)
  const ctxRef = useRef<AudioContext | null>(null)
  const sourceRef = useRef<AudioBufferSourceNode | null>(null)

  const stop = useCallback(() => {
    sourceRef.current?.stop()
    sourceRef.current = null
    setIsSpeaking(false)
  }, [setIsSpeaking])

  const speak = useCallback(async (text: string) => {
    if (!settings || !text.trim()) return
    stop()
    setIsSpeaking(true)
    try {
      const result = await window.electronAPI.synthesize({ text, config: settings.tts })
      if (!ctxRef.current || ctxRef.current.state === 'closed') ctxRef.current = new AudioContext()
      const ctx = ctxRef.current
      const decoded = await ctx.decodeAudioData(result.audioBuffer)
      const source = ctx.createBufferSource()
      source.buffer = decoded
      source.connect(ctx.destination)
      sourceRef.current = source
      source.onended = () => setIsSpeaking(false)
      source.start(0)
    } catch (err) {
      setIsSpeaking(false)
      console.error('TTS error:', err)
    }
  }, [settings, stop, setIsSpeaking])

  return { speak, stop }
}
