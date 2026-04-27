import { useCallback, useRef } from 'react'
import { useAppStore } from '../store/appStore.js'
import type { TtsWord } from '../types/index.js'

export function useTTS() {
  const settings         = useAppStore(s => s.settings)
  const setIsSpeaking    = useAppStore(s => s.setIsSpeaking)
  const setIsLoading     = useAppStore(s => s.setIsLoading)
  const setIsPaused      = useAppStore(s => s.setIsPaused)
  const setAudio         = useAppStore(s => s.setAudio)
  const setCurrentWordIndex = useAppStore(s => s.setCurrentWordIndex)
  const setTtsSource     = useAppStore(s => s.setTtsSource)
  const addToast         = useAppStore(s => s.addToast)

  const ctxRef    = useRef<AudioContext | null>(null)
  const sourceRef = useRef<AudioBufferSourceNode | null>(null)
  const rafRef    = useRef<number>(0)
  const epochRef  = useRef(0)
  const startTimeRef = useRef(0)
  const durationRef  = useRef(0)

  const cancelRaf = () => { cancelAnimationFrame(rafRef.current); rafRef.current = 0 }

  const startProgress = (ctx: AudioContext, startTime: number, duration: number, words: TtsWord[] | null) => {
    const tick = () => {
      const elapsedMs = (ctx.currentTime - startTime) * 1000
      setAudio(duration, Math.min(elapsedMs / (duration * 1000), 1))
      if (words?.length) {
        const idx = words.findLastIndex(w => w.startMs <= elapsedMs)
        setCurrentWordIndex(idx)
      }
      if (elapsedMs < duration * 1000) rafRef.current = requestAnimationFrame(tick)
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
    setCurrentWordIndex(-1)
    setTtsSource(null)
  }, [setIsSpeaking, setIsLoading, setIsPaused, setAudio, setCurrentWordIndex, setTtsSource])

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
    // resume progress tracking — words stored via closure in startProgress aren't accessible here,
    // so we restart without word highlighting (progress bar still works)
    const tick = () => {
      const elapsedMs = (ctx.currentTime - startTimeRef.current) * 1000
      setAudio(durationRef.current, Math.min(elapsedMs / (durationRef.current * 1000), 1))
      rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
  }, [setIsPaused, setIsSpeaking, setAudio])

  const speak = useCallback(async (text: string, opts?: { force?: boolean }) => {
    if (!text.trim()) return
    if (!settings) { addToast('Settings not loaded yet — try again in a moment.', 'warning'); return }
    stop()
    const epoch = ++epochRef.current
    setIsLoading(true)
    try {
      const result = await window.electronAPI.synthesize({ text, config: settings.tts }, opts?.force)
      if (epoch !== epochRef.current) return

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

      setTtsSource(result.cacheStatus)
      setIsLoading(false)
      setIsSpeaking(true)
      setAudio(duration, 0)
      setCurrentWordIndex(-1)

      source.onended = () => {
        if (epoch !== epochRef.current) return
        cancelRaf()
        setIsSpeaking(false)
        setIsPaused(false)
        setAudio(0, 0)
        setCurrentWordIndex(-1)
      }

      source.start(0)
      startProgress(ctx, startTime, duration, result.words)
    } catch (err) {
      if (epoch !== epochRef.current) return
      setIsLoading(false)
      setIsSpeaking(false)
      const msg = err instanceof Error ? err.message : String(err)
      addToast(`TTS failed: ${msg.replace(/^Error: Error invoking remote method '[^']+': /, '')}`)
      console.error('TTS error:', err)
    }
  }, [settings, stop, setIsLoading, setIsSpeaking, setIsPaused, setAudio, setCurrentWordIndex, setTtsSource, addToast])

  return { speak, stop, pause, resume }
}
