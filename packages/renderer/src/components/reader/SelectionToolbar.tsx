import { useTTS } from '../../hooks/useTTS.js'
import { useAppStore } from '../../store/appStore.js'

interface Props { text: string; onDismiss: () => void }

export function SelectionToolbar({ text, onDismiss }: Props) {
  const { speak, stop } = useTTS()
  const isSpeaking = useAppStore(s => s.isSpeaking)
  return (
    <div className="selection-toolbar">
      <span className="sel-preview">{text.length > 70 ? text.slice(0, 70) + '…' : text}</span>
      <div className="sel-actions">
        {isSpeaking
          ? <button className="btn btn-secondary btn-sm" onClick={stop}>⏹ Stop</button>
          : <button className="btn btn-primary btn-sm" onClick={() => speak(text)}>▶ Speak</button>}
        <button className="btn btn-secondary btn-sm" onClick={onDismiss}>✕</button>
      </div>
    </div>
  )
}
