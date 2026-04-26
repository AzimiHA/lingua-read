import { useCallback, useRef } from 'react'
import { useAppStore } from '../store/appStore.js'

export function useTTS() {
  const settings = useAppStore(s => s.settings)
  const setIsSpeaking = useAppStore(s => s.setIsSpeaking)
  const setIsLoading = useAppStore(s => s.setIsLoading)
  const setIsPaused = useAppStore(s => s.setIsPaused)
  const setAudio = useAppStore(s => s.setAudio)

  const ctxRef = useRef<AudioContext | null>(null)
  const sourceRef = useRef<AudioBufferSourceNode | null>(null)
  const rafRef = useRef<number>(0)
  const startTimeRef = useRef(0)
  const durationRef = useRef(0)
  // bumped on each speak() call so stale async continuations self-cancel
  const epochRef = useRef(0)

  const cancelRaf = () => { cancelAnimationFrame(rafRef.current); rafRef.current = 0 }

  const startProgress = (ctx: AudioContext, startTime: number, duration: number) => {
    const tick = () => {
      const elapsed = ctx.currentTime - startTime
      setAudio(duration, Math.min(elapsed / duration, 1))
      if (elapsed < duration) rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
  }

  const stop = useCallback(() => {
    epochRef.current++
    cancelRaf()
    try { sourceRef.current?.stop() } catch { /* already stopped */ }
    sourceRef.current = null
    setIsSpeaking(false)
    setIsLoading(false)
    setIsPaused(false)
    setAudio(0, 0)
  }, [setIsSpeaking, setIsLoading, setIsPaused, setAudio])

  const pause = useCallback(() => {
    ctxRef.current?.suspend()
    cancelRaf()
    setIsPaused(true)
    setIsSpeaking(false)
  }, [setIsPaused, setIsSpeaking])

  const resume = useCallback(() => {
    const ctx = ctxRef.current
    if (!ctx) return
    ctx.resume()
    setIsPaused(false)
    setIsSpeaking(true)
    startProgress(ctx, startTimeRef.current, durationRef.current)
  }, [setIsPaused, setIsSpeaking])

  const speak = useCallback(async (text: string) => {
    if (!settings || !text.trim()) return
    stop()
    const epoch = ++epochRef.current
    setIsLoading(true)
    try {
      const result = await window.electronAPI.synthesize({ text, config: settings.tts })
      if (epoch !== epochRef.current) return  // stop() was called while loading

      if (!ctxRef.current || ctxRef.current.state === 'closed') ctxRef.current = new AudioContext()
      const ctx = ctxRef.current
      const decoded = await ctx.decodeAudioData(result.audioBuffer)
      if (epoch !== epochRef.current) return

      const source = ctx.createBufferSource()
      source.buffer = decoded
      source.connect(ctx.destination)
      sourceRef.current = source

      const duration = decoded.duration
      durationRef.current = duration
      const startTime = ctx.currentTime
      startTimeRef.current = startTime

      source.onended = () => {
        if (epoch !== epochRef.current) return
        cancelRaf()
        setIsSpeaking(false)
        setIsPaused(false)
        setAudio(0, 0)
      }

      setIsLoading(false)
      setIsSpeaking(true)
      setAudio(duration, 0)
      source.start(0)
      startProgress(ctx, startTime, duration)
    } catch (err) {
      if (epoch !== epochRef.current) return
      setIsLoading(false)
      setIsSpeaking(false)
      console.error('TTS error:', err)
    }
  }, [settings, stop, setIsLoading, setIsSpeaking, setIsPaused, setAudio])

  return { speak, stop, pause, resume }
}
