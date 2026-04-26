import { useEffect, useRef, useCallback } from 'react'
import ePub from 'epubjs'
import type { Document as Doc } from '../../types/index.js'

interface Props { doc: Doc; onTextSelected: (t: string) => void }

export function EpubViewer({ doc, onTextSelected }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const renditionRef = useRef<any>(null)
  const bookRef = useRef<any>(null)

  const savePos = useCallback((cfi: string) => {
    window.electronAPI.updatePosition(doc.id, { type: 'epub', cfi }).catch(() => {})
  }, [doc.id])

  useEffect(() => {
    if (!containerRef.current || !doc.storedPath) return
    let cancelled = false

    window.electronAPI.readFile(doc.storedPath).then(buf => {
      if (cancelled || !containerRef.current) return

      const book = ePub(buf as any)
      bookRef.current = book

      const rendition = book.renderTo(containerRef.current, { width: '100%', height: '100%', spread: 'none' })
      renditionRef.current = rendition

      rendition.themes.register('app', {
        body: { 'font-family': "'Vazirmatn','Tahoma',sans-serif", 'line-height': '1.7' },
      })
      rendition.themes.select('app')

      const startCfi = doc.readingPositionJson
        ? (() => { try { const p = JSON.parse(doc.readingPositionJson!); return p.type === 'epub' ? p.cfi : undefined } catch { return undefined } })()
        : undefined
      rendition.display(startCfi)

      rendition.on('selected', (_cfi: string, contents: any) => {
        const text = contents?.window?.getSelection()?.toString().trim() ?? ''
        if (text) onTextSelected(text)
      })
      rendition.on('relocated', (loc: any) => { if (loc?.start?.cfi) savePos(loc.start.cfi) })
    }).catch(err => console.error('EPUB load error:', err))

    return () => { cancelled = true; bookRef.current?.destroy() }
  }, [doc.storedPath])

  return (
    <div className="epub-viewer">
      <div className="epub-controls">
        <button className="btn btn-secondary btn-sm" onClick={() => renditionRef.current?.prev()}>← Prev</button>
        <button className="btn btn-secondary btn-sm" onClick={() => renditionRef.current?.next()}>Next →</button>
      </div>
      <div ref={containerRef} className="epub-canvas" />
    </div>
  )
}
