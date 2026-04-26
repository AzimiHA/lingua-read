import { useState, useCallback, useRef, useEffect } from 'react'
import { Document, Page, pdfjs } from 'react-pdf'
import 'react-pdf/dist/Page/TextLayer.css'
import 'react-pdf/dist/Page/AnnotationLayer.css'
import type { Document as Doc } from '../../types/index.js'
// Worker is copied to public/ to ensure version match with react-pdf's bundled pdfjs-dist
pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs'

interface Props { doc: Doc; onTextSelected: (t: string) => void }

export function PdfViewer({ doc, onTextSelected }: Props) {
  const [numPages, setNumPages] = useState(0)
  const [fileUrl, setFileUrl] = useState<string | null>(null)
  const [page, setPage] = useState(() => {
    if (!doc.readingPositionJson) return 1
    try { const p = JSON.parse(doc.readingPositionJson); return p.type === 'pdf' ? p.page : 1 } catch { return 1 }
  })
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!doc.storedPath) return
    let blobUrl: string | null = null
    window.electronAPI.readFile(doc.storedPath)
      .then(buf => {
        const blob = new Blob([buf], { type: 'application/pdf' })
        blobUrl = URL.createObjectURL(blob)
        setFileUrl(blobUrl)
      })
      .catch(err => console.error('Failed to read PDF:', err))
    return () => { if (blobUrl) URL.revokeObjectURL(blobUrl) }
  }, [doc.storedPath])

  const handleMouseUp = useCallback(() => {
    const text = window.getSelection()?.toString().trim() ?? ''
    if (text) onTextSelected(text)
  }, [onTextSelected])

  const go = (delta: number) => {
    const p = Math.max(1, Math.min(numPages, page + delta))
    setPage(p)
    window.electronAPI.updatePosition(doc.id, { type: 'pdf', page: p, scrollTop: 0 }).catch(() => {})
  }

  if (!fileUrl) return <div style={{ padding: 24, color: 'var(--text-muted)' }}>Loading PDF…</div>

  return (
    <div className="pdf-viewer" onMouseUp={handleMouseUp}>
      <div className="pdf-controls">
        <button className="btn btn-secondary btn-sm" onClick={() => go(-1)} disabled={page <= 1}>← Prev</button>
        <span className="page-info">{page} / {numPages}</span>
        <button className="btn btn-secondary btn-sm" onClick={() => go(1)} disabled={page >= numPages}>Next →</button>
      </div>
      <div className="pdf-canvas-wrap" ref={containerRef}>
        <Document
          file={fileUrl}
          onLoadSuccess={({ numPages }) => setNumPages(numPages)}
          onLoadError={e => console.error('PDF load error:', e)}
        >
          <Page
            pageNumber={page}
            renderTextLayer
            renderAnnotationLayer
            width={Math.min(containerRef.current?.clientWidth ?? 800, 900)}
          />
        </Document>
      </div>
    </div>
  )
}
