import { useTTS } from '../../hooks/useTTS.js'
import { useAppStore } from '../../store/appStore.js'

interface Props { text: string; isOcrProcessing?: boolean; onDismiss: () => void }

function fmt(s: number) {
  const t = Math.max(0, Math.ceil(s))
  return `${Math.floor(t / 60)}:${(t % 60).toString().padStart(2, '0')}`
}

export function SelectionToolbar({ text, isOcrProcessing, onDismiss }: Props) {
  const { speak, stop, pause, resume } = useTTS()
  const isSpeaking      = useAppStore(s => s.isSpeaking)
  const isLoading       = useAppStore(s => s.isLoading)
  const isPaused        = useAppStore(s => s.isPaused)
  const audioDuration   = useAppStore(s => s.audioDuration)
  const audioProgress   = useAppStore(s => s.audioProgress)
  const currentWordIndex = useAppStore(s => s.currentWordIndex)
  const ttsSource       = useAppStore(s => s.ttsSource)

  const active    = isSpeaking || isPaused
  const remaining = audioDuration > 0 ? audioDuration * (1 - audioProgress) : 0
  const words     = text.split(/\s+/).filter(Boolean)

  const cacheLabel = ttsSource === 'exact' ? '⚡' : ttsSource === 'sliced' ? '✂' : null

  return (
    <div className="selection-toolbar">
      {/* Word-highlighted preview */}
      <div className="sel-preview" dir="auto">
        {active && currentWordIndex >= 0
          ? words.map((w, i) => (
              <span key={i} className={i === currentWordIndex ? 'word-active' : ''}>{w} </span>
            ))
          : <span>{text.length > 80 ? text.slice(0, 80) + '…' : text}</span>
        }
      </div>

      {active && audioDuration > 0 && (
        <div className="sel-progress-wrap">
          <div className="sel-progress-bar">
            <div className="sel-progress-fill" style={{ width: `${audioProgress * 100}%` }} />
          </div>
          <span className="sel-time">{fmt(remaining)}</span>
        </div>
      )}

      <div className="sel-actions">
        {cacheLabel && <span className="sel-cache-badge" title={ttsSource === 'exact' ? 'Exact cache hit' : 'Sliced from cache'}>{cacheLabel}</span>}

        {isOcrProcessing ? (
          <span className="sel-loading"><span className="sel-spinner" />Recognizing…</span>
        ) : isLoading ? (
          <span className="sel-loading"><span className="sel-spinner" />Generating…</span>
        ) : isSpeaking ? (
          <button className="btn btn-secondary btn-sm" onClick={pause}>⏸ Pause</button>
        ) : isPaused ? (
          <button className="btn btn-primary btn-sm" onClick={resume}>▶ Resume</button>
        ) : (
          <button className="btn btn-primary btn-sm" onClick={() => speak(text)}>▶ Speak</button>
        )}

        {ttsSource != null && !isLoading && !active && (
          <button className="btn btn-secondary btn-sm" onClick={() => speak(text, { force: true })} title="Re-synthesize (bypass cache)">↺</button>
        )}

        {(active || isLoading) && (
          <button className="btn btn-secondary btn-sm" onClick={stop}>⏹</button>
        )}
        {!isOcrProcessing && !isLoading && !active && (
          <button className="btn btn-secondary btn-sm" onClick={onDismiss}>✕</button>
        )}
      </div>
    </div>
  )
}
