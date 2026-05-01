import type { Document } from '../../types/index.js'

const ICON: Record<string, string> = { pdf: '📄', epub: '📖', url: '🌐' }
const LANG: Record<string, string> = { 'fa-IR': 'FA', 'en-US': 'EN', mixed: '—' }

interface Props { doc: Document; onOpen: () => void; onDelete: () => void }

export function DocumentCard({ doc, onOpen, onDelete }: Props) {
  return (
    <div className="doc-card" onClick={onOpen}>
      <div className="doc-icon">{ICON[doc.type]}</div>
      <div className="doc-info">
        <div className="doc-title">{doc.title}</div>
        {doc.author && <div className="doc-author">{doc.author}</div>}
        <div className="doc-meta">
          <span className="doc-lang">{LANG[doc.language]}</span>
          <span>{new Date(doc.addedAt).toLocaleDateString()}</span>
        </div>
      </div>
      <button
        className="doc-delete btn btn-danger btn-sm"
        onClick={e => { e.stopPropagation(); onDelete() }}
        title="Delete"
      >🗑</button>
    </div>
  )
}
