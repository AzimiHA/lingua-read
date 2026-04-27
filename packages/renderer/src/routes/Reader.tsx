import { useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAppStore } from '../store/appStore.js'
import { PdfViewer } from '../components/reader/PdfViewer.js'
import { EpubViewer } from '../components/reader/EpubViewer.js'
import { WebViewer } from '../components/reader/WebViewer.js'
import { SelectionToolbar } from '../components/reader/SelectionToolbar.js'

export function Reader() {
  const navigate = useNavigate()
  const currentDoc = useAppStore(s => s.currentDoc)
  const [selectedText, setSelectedText] = useState('')
  const [ocrProcessing, setOcrProcessing] = useState(false)

  const onText    = useCallback((t: string) => setSelectedText(t), [])
  const dismiss   = useCallback(() => setSelectedText(''), [])
  const ocrStart  = useCallback(() => setOcrProcessing(true), [])
  const ocrEnd    = useCallback(() => setOcrProcessing(false), [])

  if (!currentDoc) return (
    <div className="reader-empty">
      <p>No document open.</p>
      <button className="btn btn-primary" onClick={() => navigate('/')}>← Library</button>
    </div>
  )

  const isRTL = currentDoc.language === 'fa-IR'

  return (
    <div className={`reader-page${isRTL ? ' rtl' : ''}`}>
      <div className="reader-topbar">
        <button className="btn btn-secondary btn-sm" onClick={() => navigate('/')}>← Library</button>
        <span className="reader-title">{currentDoc.title}</span>
      </div>
      <div className="reader-body">
        {currentDoc.type === 'pdf'  && <PdfViewer  doc={currentDoc} onTextSelected={onText} onOcrStart={ocrStart} onOcrEnd={ocrEnd} />}
        {currentDoc.type === 'epub' && <EpubViewer doc={currentDoc} onTextSelected={onText} />}
        {currentDoc.type === 'url'  && <WebViewer  doc={currentDoc} onTextSelected={onText} />}
      </div>
      {(selectedText || ocrProcessing) && (
        <SelectionToolbar text={selectedText} isOcrProcessing={ocrProcessing} onDismiss={dismiss} />
      )}
    </div>
  )
}
