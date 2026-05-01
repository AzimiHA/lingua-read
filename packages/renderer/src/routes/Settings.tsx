import { useState, useEffect } from 'react'
import { useAppStore } from '../store/appStore.js'
import type { TTSEngine, OCREngine, AppSettings } from '../types/index.js'

export function Settings() {
  const { settings, setSettings } = useAppStore()
  const [keys, setKeys] = useState({ openai: '', google: '', azure: '', azureRegion: 'eastus' })
  const [voices, setVoices] = useState<Array<{ id: string; displayName: string }>>([])
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (!settings) window.electronAPI.getSettings().then(setSettings)
  }, [])

  useEffect(() => {
    if (!settings) return
    setKeys(k => ({ ...k, azureRegion: settings.apiKeys.azureRegion || 'eastus' }))
    loadVoices(settings.tts.engine, settings.tts.language)
  }, [settings?.tts.engine, settings?.tts.language])

  const loadVoices = async (engine: TTSEngine, lang: string) => {
    try { setVoices(await window.electronAPI.listVoices(engine, lang)) } catch { setVoices([]) }
  }

  if (!settings) return <div className="settings-page"><p>Loading…</p></div>

  const patch = async (p: Partial<AppSettings['tts']>) => {
    const updated = { ...settings, tts: { ...settings.tts, ...p } }
    setSettings(updated)
    await window.electronAPI.updateSettings({ tts: updated.tts })
  }

  const saveKey = async (engine: string, key: string, extra?: Record<string, string>) => {
    if (!key) return
    await window.electronAPI.setApiKey(engine, key, extra)
    setSaved(true); setTimeout(() => setSaved(false), 2000)
  }

  return (
    <div className="settings-page">
      <h1>Settings</h1>

      <section className="settings-section">
        <h2>TTS Engine</h2>
        <div className="field-row">
          <label>Engine</label>
          <select value={settings.tts.engine} onChange={e => patch({ engine: e.target.value as TTSEngine })}>
            <option value="openai">OpenAI</option>
            <option value="gemini">Gemini (Google)</option>
            <option value="google">Google Cloud TTS</option>
            <option value="azure">Azure</option>
          </select>
        </div>
        <div className="field-row">
          <label>Language</label>
          <select value={settings.tts.language} onChange={e => patch({ language: e.target.value as 'fa-IR' | 'en-US' })}>
            <option value="fa-IR">Farsi (fa-IR)</option>
            <option value="en-US">English (en-US)</option>
          </select>
        </div>
        <div className="field-row">
          <label>Voice</label>
          <select value={settings.tts.voiceId} onChange={e => patch({ voiceId: e.target.value })}>
            {voices.length === 0 && <option value={settings.tts.voiceId}>{settings.tts.voiceId || '(none loaded)'}</option>}
            {voices.map(v => <option key={v.id} value={v.id}>{v.displayName}</option>)}
          </select>
          <button className="btn btn-secondary btn-sm" onClick={() => loadVoices(settings.tts.engine, settings.tts.language)}>↺</button>
        </div>
        <div className="field-row">
          <label>Voice ID (manual)</label>
          <input
            type="text"
            placeholder="e.g. fa-IR-Wavenet-A"
            value={settings.tts.voiceId}
            onChange={e => patch({ voiceId: e.target.value })}
          />
        </div>
        {settings.tts.engine === 'google' && (
          <div className="field-row">
            <label>Google model</label>
            <select value={settings.tts.googleModel ?? ''} onChange={e => patch({ googleModel: e.target.value })}>
              <option value="">None (Standard / WaveNet / Neural2)</option>
              <option value="chirp-hd">chirp-hd (named voices: Sulafat, Aoede…)</option>
              <option value="chirp">chirp</option>
              <option value="studio">studio</option>
            </select>
          </div>
        )}
        <div className="field-row">
          <label>Speed ({settings.tts.speed.toFixed(1)}x)</label>
          <input type="range" min="0.5" max="2" step="0.1" value={settings.tts.speed} onChange={e => patch({ speed: parseFloat(e.target.value) })} />
        </div>
        <div className="field-row">
          <label>Pitch ({settings.tts.pitch > 0 ? '+' : ''}{settings.tts.pitch} st)</label>
          <input type="range" min="-20" max="20" step="1" value={settings.tts.pitch} onChange={e => patch({ pitch: parseInt(e.target.value) })} />
        </div>
      </section>

      <section className="settings-section">
        <h2>API Keys</h2>
        <p className="settings-note">Keys are encrypted on disk. Leave blank to keep the existing key.</p>
        <div className="field-row">
          <label>OpenAI</label>
          <input type="password" placeholder="sk-…" value={keys.openai} onChange={e => setKeys(k => ({ ...k, openai: e.target.value }))} />
          <button className="btn btn-secondary btn-sm" onClick={() => saveKey('openai', keys.openai)}>Save</button>
        </div>
        <div className="field-row">
          <label>Google / Gemini</label>
          <input type="password" placeholder="AIza…" value={keys.google} onChange={e => setKeys(k => ({ ...k, google: e.target.value }))} />
          <button className="btn btn-secondary btn-sm" onClick={() => saveKey('google', keys.google)}>Save</button>
        </div>
        <div className="field-row">
          <label>Azure Key</label>
          <input type="password" value={keys.azure} onChange={e => setKeys(k => ({ ...k, azure: e.target.value }))} />
        </div>
        <div className="field-row">
          <label>Azure Region</label>
          <input type="text" placeholder="eastus" value={keys.azureRegion} onChange={e => setKeys(k => ({ ...k, azureRegion: e.target.value }))} />
          <button className="btn btn-secondary btn-sm" onClick={() => saveKey('azure', keys.azure, { azureRegion: keys.azureRegion })}>Save</button>
        </div>
        {saved && <p className="save-ok">✓ Saved</p>}
      </section>

      <section className="settings-section">
        <h2>Word Alignment</h2>
        <p className="settings-note">After each new synthesis, sends the audio to OpenAI Whisper to get word-level timestamps. Enables word-by-word highlighting for every TTS engine, including Gemini. Requires an OpenAI API key. Adds ~2 s per new sentence (cached results are instant).</p>
        <div className="field-row">
          <label>Whisper alignment</label>
          <label className="toggle">
            <input
              type="checkbox"
              checked={settings.whisperAlignment ?? false}
              onChange={e => {
                const updated = { ...settings, whisperAlignment: e.target.checked }
                setSettings(updated)
                window.electronAPI.updateSettings({ whisperAlignment: updated.whisperAlignment })
              }}
            />
            <span className="toggle-track" />
          </label>
        </div>
      </section>

      <section className="settings-section">
        <h2>OCR Engine</h2>
        <p className="settings-note">Used when reading the Text view of a PDF. Tesseract runs locally (free). Google/Azure use your existing API keys.</p>
        <div className="field-row">
          <label>Engine</label>
          <select
            value={settings.ocr?.engine ?? 'tesseract'}
            onChange={e => {
              const updated = { ...settings, ocr: { engine: e.target.value as OCREngine } }
              setSettings(updated)
              window.electronAPI.updateSettings({ ocr: updated.ocr })
            }}
          >
            <option value="tesseract">Tesseract (local, free)</option>
            <option value="openai">OpenAI GPT-4o Vision</option>
            <option value="google">Google Cloud Vision</option>
            <option value="azure">Azure Computer Vision</option>
          </select>
        </div>
      </section>

      <section className="settings-section">
        <h2>Reader</h2>
        <div className="field-row">
          <label>Font size ({settings.reader.fontSize}px)</label>
          <input type="range" min="12" max="28" step="1" value={settings.reader.fontSize}
            onChange={e => {
              const updated = { ...settings, reader: { ...settings.reader, fontSize: parseInt(e.target.value) } }
              setSettings(updated); window.electronAPI.updateSettings({ reader: updated.reader })
            }} />
        </div>
        <div className="field-row">
          <label>Theme</label>
          <select value={settings.reader.theme}
            onChange={e => {
              const updated = { ...settings, reader: { ...settings.reader, theme: e.target.value as AppSettings['reader']['theme'] } }
              setSettings(updated); window.electronAPI.updateSettings({ reader: updated.reader })
            }}>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
            <option value="sepia">Sepia</option>
          </select>
        </div>
      </section>
    </div>
  )
}
