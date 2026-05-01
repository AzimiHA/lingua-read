import { useState, useCallback, useRef, useEffect } from 'react'
import { Document, Page, pdfjs } from 'react-pdf'
import 'react-pdf/dist/Page/TextLayer.css'
import 'react-pdf/dist/Page/AnnotationLayer.css'
import { useAppStore } from '../../store/appStore.js'
import type { Document as Doc, OCREngine } from '../../types/index.js'

pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs'

type View = 'pdf' | 'split' | 'text'

interface Props {
  doc: Doc
  onTextSelected: (t: string) => void
  onOcrStart: () => void
  onOcrEnd: () => void
}

export function PdfViewer({ doc, onTextSelected, onOcrStart, onOcrEnd }: Props) {
  const [numPages, setNumPages]         = useState(0)
  const [fileUrl, setFileUrl]           = useState<string | null>(null)
  const [view, setView]                 = useState<View>('pdf')
  const [ocrText, setOcrText]           = useState<string | null>(null)
  const [isOcrLoading, setIsOcrLoading] = useState(false)
  const [pageRendered, setPageRendered] = useState(false)
  const [isEditing, setIsEditing]       = useState(false)
  const [editDraft, setEditDraft]       = useState('')
  const [page, setPage] = useState(() => {
    if (!doc.readingPositionJson) return 1
    try { const p = JSON.parse(doc.readingPositionJson); return p.type === 'pdf' ? p.page : 1 } catch { return 1 }
  })
  const canvasWrapRef    = useRef<HTMLDivElement>(null)
  const settings              = useAppStore(s => s.settings)
  const currentWordIndex      = useAppStore(s => s.currentWordIndex)
  const selectionWordOffset   = useAppStore(s => s.selectionWordOffset)
  const setSelectionWordOffset = useAppStore(s => s.setSelectionWordOffset)
  const addToast              = useAppStore(s => s.addToast)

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

  useEffect(() => {
    setOcrText(null)
    setPageRendered(false)
    setIsEditing(false)
  }, [page])

  // Run OCR once page is rendered and we're in text/split view
  useEffect(() => {
    if (!pageRendered || ocrText !== null || isOcrLoading || view === 'pdf') return
    const canvas = canvasWrapRef.current?.querySelector('canvas')
    if (!canvas) return
    runOcrFromCanvas(canvas)
  }, [pageRendered, view, ocrText])

  const captureCanvas = (): string | null => {
    const canvas = canvasWrapRef.current?.querySelector('canvas')
    if (!canvas || canvas.width === 0) return null
    return canvas.toDataURL('image/png').split(',')[1]
  }

  const runOcrFromCanvas = async (canvas: HTMLCanvasElement) => {
    if (canvas.width === 0 || canvas.height === 0) return
    runOcrFromBase64(canvas.toDataURL('image/png').split(',')[1])
  }

  const runOcrFromBase64 = async (imageBase64: string, force = false) => {
    const engine: OCREngine = settings?.ocr?.engine ?? 'tesseract'
    setIsOcrLoading(true)
    setIsEditing(false)
    onOcrStart()
    try {
      const { markdown } = await window.electronAPI.ocrPage(imageBase64, doc.id, page, doc.language, engine, force)
      setOcrText(markdown)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      addToast(`OCR failed: ${msg.replace(/^Error: Error invoking remote method '[^']+': /, '')}`)
      console.error('OCR error:', err)
      setOcrText('')
    } finally {
      setIsOcrLoading(false)
      onOcrEnd()
    }
  }

  const rerunOcr = () => {
    if (isOcrLoading) return
    const b64 = captureCanvas()
    if (!b64) return
    setOcrText(null)
    runOcrFromBase64(b64, true)
  }

  const startEditing = () => {
    setEditDraft(ocrText ?? '')
    setIsEditing(true)
  }

  const saveEdit = async () => {
    const trimmed = editDraft
    setOcrText(trimmed)
    setIsEditing(false)
    try {
      await window.electronAPI.ocrUpdateCache(doc.id, page, trimmed)
    } catch (err) {
      console.error('Failed to save OCR edit:', err)
    }
  }

  const cancelEdit = () => {
    setIsEditing(false)
    setEditDraft('')
  }

  const switchView = (next: View) => {
    if (next !== 'pdf' && ocrText === null && !isOcrLoading && pageRendered) {
      const b64 = captureCanvas()
      if (b64) { setView(next); runOcrFromBase64(b64); return }
    }
    setView(next)
    if (next === 'pdf') setIsEditing(false)
  }

  const handlePdfMouseUp = useCallback(() => {
    const text = window.getSelection()?.toString().trim() ?? ''
    if (text) onTextSelected(text)
  }, [onTextSelected])

  const handleTextMouseUp = useCallback(() => {
    if (isEditing) return
    const text = window.getSelection()?.toString().trim() ?? ''
    if (!text) return
    // Compute where this selection starts in the full page word list
    if (ocrText) {
      const charIdx = ocrText.indexOf(text.trim())
      if (charIdx >= 0) {
        const before = ocrText.slice(0, charIdx).trim()
        setSelectionWordOffset(before ? before.split(/\s+/).length : 0)
      }
    }
    onTextSelected(text)
  }, [onTextSelected, isEditing, ocrText, setSelectionWordOffset])

  const go = (delta: number) => {
    const p = Math.max(1, Math.min(numPages, page + delta))
    setPage(p)
    window.electronAPI.updatePosition(doc.id, { type: 'pdf', page: p, scrollTop: 0 }).catch(() => {})
  }

  if (!fileUrl) return <div style={{ padding: 24, color: 'var(--text-muted)' }}>Loading PDF…</div>

  const showPdf  = view === 'pdf'  || view === 'split'
  const showText = view === 'text' || view === 'split'
  const ocrEngine = settings?.ocr?.engine ?? 'tesseract'
  const showTesseractWarning = view !== 'pdf' && ocrEngine === 'tesseract' && doc.language === 'fa-IR'

  return (
    <div className="pdf-viewer">
      <div className="pdf-controls">
        <button className="btn btn-secondary btn-sm" onClick={() => go(-1)} disabled={page <= 1}>← Prev</button>
        <span className="page-info">{page} / {numPages || '?'}</span>
        <button className="btn btn-secondary btn-sm" onClick={() => go(1)} disabled={page >= numPages}>Next →</button>

        {view !== 'pdf' && !isOcrLoading && ocrText !== null && !isEditing && (
          <>
            <button className="btn btn-secondary btn-sm" onClick={startEditing} title="Edit OCR text">✏ Edit</button>
            <button className="btn btn-secondary btn-sm" onClick={rerunOcr} title="Re-run OCR on this page">↺ Re-OCR</button>
          </>
        )}
        {isEditing && (
          <>
            <button className="btn btn-primary btn-sm" onClick={saveEdit}>✓ Save</button>
            <button className="btn btn-secondary btn-sm" onClick={cancelEdit}>✕ Cancel</button>
          </>
        )}

        <div className="pdf-tab-bar">
          <button className={`pdf-tab${view === 'pdf'   ? ' active' : ''}`} onClick={() => switchView('pdf')}>PDF</button>
          <button className={`pdf-tab${view === 'split' ? ' active' : ''}`} onClick={() => switchView('split')}>Split</button>
          <button className={`pdf-tab${view === 'text'  ? ' active' : ''}`} onClick={() => switchView('text')}>Text</button>
        </div>
      </div>

      {showTesseractWarning && (
        <div className="ocr-warn">
          Tesseract has poor Farsi accuracy. Switch to <strong>Google Cloud Vision</strong> or <strong>Azure</strong> in Settings for better results.
        </div>
      )}

      <div className="pdf-main-area">
        <div
          className="pdf-canvas-side"
          ref={canvasWrapRef}
          onMouseUp={handlePdfMouseUp}
          style={{ display: showPdf ? undefined : 'none' }}
        >
          <Document
            file={fileUrl}
            onLoadSuccess={({ numPages }) => setNumPages(numPages)}
            onLoadError={e => console.error('PDF load error:', e)}
          >
            <Page
              pageNumber={page}
              renderTextLayer
              renderAnnotationLayer
              width={Math.min(canvasWrapRef.current?.clientWidth ?? 800, 900)}
              onRenderSuccess={() => setPageRendered(true)}
            />
          </Document>
        </div>

        {showText && (
          <div className={`ocr-panel${view === 'split' ? ' split' : ''}`}>
            {isOcrLoading ? (
              <div className="ocr-loading"><span className="sel-spinner" /> Recognizing text…</div>
            ) : ocrText === null ? (
              <div className="ocr-loading"><span className="sel-spinner" /> Waiting for page…</div>
            ) : isEditing ? (
              <textarea
                className="ocr-editor"
                value={editDraft}
                onChange={e => setEditDraft(e.target.value)}
                dir="auto"
                spellCheck={false}
              />
            ) : ocrText === '' ? (
              <div className="ocr-empty">No text recognized. Try <strong>↺ Re-OCR</strong> or switch to a cloud OCR engine in Settings.</div>
            ) : (
              <div className="ocr-text" dir="auto" onMouseUp={handleTextMouseUp}>
                {ocrText.split('\n').map((line, li) => (
                  <p key={li}>
                    {line.split(/\s+/).filter(Boolean).map((word, wi) => {
                      const globalIdx = ocrText.split('\n').slice(0, li).join('\n').split(/\s+/).filter(Boolean).length + wi
                      const isActive = currentWordIndex >= 0 && globalIdx === selectionWordOffset + currentWordIndex
                      return (
                        <span key={wi} className={isActive ? 'word-active' : ''}>{word}{' '}</span>
                      )
                    })}
                  </p>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
