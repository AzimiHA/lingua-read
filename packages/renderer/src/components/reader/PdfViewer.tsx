import { useState, useCallback, useRef } from 'react'
import { Document, Page, pdfjs } from 'react-pdf'
import 'react-pdf/dist/Page/TextLayer.css'
import 'react-pdf/dist/Page/AnnotationLayer.css'
import type { Document as Doc } from '../../types/index.js'

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString()

interface Props { doc: Doc; onTextSelected: (t: string) => void }

export function PdfViewer({ doc, onTextSelected }: Props) {
  const [numPages, setNumPages] = useState(0)
  const [page, setPage] = useState(() => {
    if (!doc.readingPositionJson) return 1
    const pos = JSON.parse(doc.readingPositionJson)
    return pos.type === 'pdf' ? pos.page : 1
  })
  const containerRef = useRef<HTMLDivElement>(null)

  const handleMouseUp = useCallback(() => {
    const text = window.getSelection()?.toString().trim() ?? ''
    if (text) onTextSelected(text)
  }, [onTextSelected])

  const go = (delta: number) => {
    const p = Math.max(1, Math.min(numPages, page + delta))
    setPage(p)
    window.electronAPI.updatePosition(doc.id, { type: 'pdf', page: p, scrollTop: 0 }).catch(() => {})
  }

  return (
    <div className="pdf-viewer" onMouseUp={handleMouseUp}>
      <div className="pdf-controls">
        <button className="btn btn-secondary btn-sm" onClick={() => go(-1)} disabled={page <= 1}>← Prev</button>
        <span className="page-info">{page} / {numPages}</span>
        <button className="btn btn-secondary btn-sm" onClick={() => go(1)} disabled={page >= numPages}>Next →</button>
      </div>
      <div className="pdf-canvas-wrap" ref={containerRef}>
        <Document
          file={doc.storedPath}
          onLoadSuccess={({ numPages }) => setNumPages(numPages)}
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
