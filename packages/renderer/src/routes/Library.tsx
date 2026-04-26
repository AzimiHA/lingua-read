import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAppStore } from '../store/appStore.js'
import { DocumentCard } from '../components/library/DocumentCard.js'

export function Library() {
  const navigate = useNavigate()
  const { documents, setDocuments, setCurrentDoc } = useAppStore()
  const [loading, setLoading] = useState(false)
  const [urlInput, setUrlInput] = useState('')
  const [showUrl, setShowUrl] = useState(false)

  const refresh = () => window.electronAPI.listDocuments({ sortBy: 'lastOpenedAt', sortDir: 'desc' }).then(setDocuments)

  useEffect(() => { refresh() }, [])

  const importFile = async () => {
    const p = await window.electronAPI.openFileDialog([{ name: 'Documents', extensions: ['pdf', 'epub'] }])
    if (!p) return
    setLoading(true)
    try { await window.electronAPI.importFile(p); refresh() } finally { setLoading(false) }
  }

  const importUrl = async () => {
    const url = urlInput.trim()
    if (!url) return
    setLoading(true)
    try { await window.electronAPI.importUrl(url); setUrlInput(''); setShowUrl(false); refresh() } finally { setLoading(false) }
  }

  const open = (doc: typeof documents[0]) => { setCurrentDoc(doc); navigate('/reader') }
  const del = async (id: string) => { await window.electronAPI.deleteDocument(id); refresh() }

  return (
    <div className="library-page">
      <div className="library-header">
        <h1>Library</h1>
        <div className="library-actions">
          <button className="btn btn-primary" onClick={importFile} disabled={loading}>
            {loading ? 'Importing…' : '+ Import File'}
          </button>
          <button className="btn btn-secondary" onClick={() => setShowUrl(v => !v)}>+ Add URL</button>
        </div>
      </div>

      {showUrl && (
        <div className="url-bar-row">
          <input
            placeholder="https://…"
            value={urlInput}
            onChange={e => setUrlInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && importUrl()}
            autoFocus
          />
          <button className="btn btn-primary" onClick={importUrl} disabled={!urlInput.trim()}>Add</button>
          <button className="btn btn-secondary" onClick={() => setShowUrl(false)}>Cancel</button>
        </div>
      )}

      {documents.length === 0
        ? <div className="library-empty"><p>No documents yet. Import a PDF, EPUB, or add a URL.</p></div>
        : <div className="doc-grid">
            {documents.map(d => (
              <DocumentCard key={d.id} doc={d} onOpen={() => open(d)} onDelete={() => del(d.id)} />
            ))}
          </div>
      }
    </div>
  )
}
