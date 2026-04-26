import { useTTS } from '../../hooks/useTTS.js'
import { useAppStore } from '../../store/appStore.js'

interface Props { text: string; onDismiss: () => void }

function fmt(s: number) {
  const t = Math.max(0, Math.ceil(s))
  return `${Math.floor(t / 60)}:${(t % 60).toString().padStart(2, '0')}`
}

export function SelectionToolbar({ text, onDismiss }: Props) {
  const { speak, stop, pause, resume } = useTTS()
  const isSpeaking = useAppStore(s => s.isSpeaking)
  const isLoading = useAppStore(s => s.isLoading)
  const isPaused = useAppStore(s => s.isPaused)
  const audioDuration = useAppStore(s => s.audioDuration)
  const audioProgress = useAppStore(s => s.audioProgress)

  const active = isSpeaking || isPaused
  const remaining = audioDuration > 0 ? audioDuration * (1 - audioProgress) : 0

  return (
    <div className="selection-toolbar">
      <span className="sel-preview">{text.length > 60 ? text.slice(0, 60) + '…' : text}</span>

      {active && audioDuration > 0 && (
        <div className="sel-progress-wrap">
          <div className="sel-progress-bar">
            <div className="sel-progress-fill" style={{ width: `${audioProgress * 100}%` }} />
          </div>
          <span className="sel-time">{fmt(remaining)}</span>
        </div>
      )}

      <div className="sel-actions">
        {isLoading ? (
          <span className="sel-loading"><span className="sel-spinner" />Generating…</span>
        ) : isSpeaking ? (
          <button className="btn btn-secondary btn-sm" onClick={pause}>⏸ Pause</button>
        ) : isPaused ? (
          <button className="btn btn-primary btn-sm" onClick={resume}>▶ Resume</button>
        ) : (
          <button className="btn btn-primary btn-sm" onClick={() => speak(text)}>▶ Speak</button>
        )}
        {(active || isLoading) && (
          <button className="btn btn-secondary btn-sm" onClick={stop}>⏹ Stop</button>
        )}
        {!isLoading && !active && (
          <button className="btn btn-secondary btn-sm" onClick={onDismiss}>✕</button>
        )}
      </div>
    </div>
  )
}
