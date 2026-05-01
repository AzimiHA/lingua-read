import { useRef, useEffect, useState } from 'react'
import type { Document as Doc } from '../../types/index.js'

interface Props { doc: Doc; onTextSelected: (t: string) => void }

export function WebViewer({ doc, onTextSelected }: Props) {
  const wvRef = useRef<any>(null)
  const urlBarRef = useRef<HTMLInputElement>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const wv = wvRef.current
    if (!wv) return

    const onIpc = (e: any) => {
      if (e.channel === 'webview:selection') {
        const text = (e.args[0] as string) ?? ''
        onTextSelected(text)
      }
    }
    const onNav = (e: any) => { if (urlBarRef.current) urlBarRef.current.value = e.url ?? doc.sourcePath }
    const onStart = () => setLoading(true)
    const onStop = () => setLoading(false)

    wv.addEventListener('ipc-message', onIpc)
    wv.addEventListener('did-navigate', onNav)
    wv.addEventListener('did-navigate-in-page', onNav)
    wv.addEventListener('did-start-loading', onStart)
    wv.addEventListener('did-stop-loading', onStop)

    return () => {
      wv.removeEventListener('ipc-message', onIpc)
      wv.removeEventListener('did-navigate', onNav)
      wv.removeEventListener('did-navigate-in-page', onNav)
      wv.removeEventListener('did-start-loading', onStart)
      wv.removeEventListener('did-stop-loading', onStop)
    }
  }, [doc.id, onTextSelected])

  const navigate = () => {
    const url = urlBarRef.current?.value
    if (url) wvRef.current?.loadURL(url)
  }

  return (
    <div className="web-viewer">
      <div className="web-nav">
        <button className="btn btn-secondary btn-sm" onClick={() => wvRef.current?.goBack()}>←</button>
        <button className="btn btn-secondary btn-sm" onClick={() => wvRef.current?.goForward()}>→</button>
        <button className="btn btn-secondary btn-sm" onClick={() => wvRef.current?.reload()}>↺</button>
        <input
          ref={urlBarRef}
          className="web-url-bar"
          defaultValue={doc.sourcePath}
          onKeyDown={e => e.key === 'Enter' && navigate()}
        />
        <button className="btn btn-primary btn-sm" onClick={navigate}>Go</button>
        {loading && <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Loading…</span>}
      </div>
      {/* webview is an Electron-specific element, not in standard JSX types */}
      {/* @ts-ignore */}
      <webview
        ref={wvRef}
        src={doc.sourcePath}
        style={{ flex: 1, width: '100%', height: '100%' }}
        allowpopups
      />
    </div>
  )
}
