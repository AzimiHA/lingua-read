import { app } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { getDb } from './database.js'
import type { Document, ReadingPosition, SortBy, SortDir } from './types.js'

interface DbRow {
  id: string; title: string; author: string | null; type: string
  source_path: string; stored_path: string | null; language: string
  added_at: number; last_opened_at: number | null; reading_position: string | null
}

function toDoc(row: DbRow): Document {
  return {
    id: row.id, title: row.title, author: row.author,
    type: row.type as Document['type'], sourcePath: row.source_path,
    storedPath: row.stored_path, language: row.language as Document['language'],
    addedAt: row.added_at, lastOpenedAt: row.last_opened_at,
    readingPositionJson: row.reading_position,
  }
}

function docsDir(): string {
  const dir = path.join(app.getPath('userData'), 'documents')
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
  return dir
}

export function listDocuments(sortBy: SortBy = 'addedAt', sortDir: SortDir = 'desc'): Document[] {
  const col = sortBy === 'addedAt' ? 'added_at' : sortBy === 'lastOpenedAt' ? 'last_opened_at' : 'title'
  const rows = getDb().prepare(`SELECT * FROM documents ORDER BY ${col} ${sortDir.toUpperCase()}`).all() as DbRow[]
  return rows.map(toDoc)
}

export function getDocument(id: string): Document | null {
  const row = getDb().prepare('SELECT * FROM documents WHERE id = ?').get(id) as DbRow | undefined
  return row ? toDoc(row) : null
}

export function touchLastOpened(id: string): void {
  getDb().prepare('UPDATE documents SET last_opened_at = ? WHERE id = ?').run(Date.now(), id)
}

export function insertDocument(doc: Document): void {
  getDb().prepare(`
    INSERT INTO documents (id,title,author,type,source_path,stored_path,language,added_at,last_opened_at,reading_position)
    VALUES (?,?,?,?,?,?,?,?,?,?)
  `).run(doc.id, doc.title, doc.author, doc.type, doc.sourcePath, doc.storedPath, doc.language, doc.addedAt, doc.lastOpenedAt, doc.readingPositionJson)
}

export function deleteDocument(id: string): void {
  const doc = getDocument(id)
  getDb().prepare('DELETE FROM documents WHERE id = ?').run(id)
  if (doc?.storedPath) {
    try { fs.rmSync(path.dirname(doc.storedPath), { recursive: true, force: true }) } catch { /* ignore */ }
  }
}

export function updateReadingPosition(id: string, position: ReadingPosition): void {
  getDb().prepare('UPDATE documents SET reading_position = ?, last_opened_at = ? WHERE id = ?')
    .run(JSON.stringify(position), Date.now(), id)
}

async function extractPdfMetadata(filePath: string): Promise<{ title: string; author: string | null }> {
  try {
    const pdfModule = await import('pdf-parse')
    const pdfParse = (pdfModule as any).default ?? pdfModule
    const data = await pdfParse(fs.readFileSync(filePath))
    return { title: data.info?.Title || path.basename(filePath, '.pdf'), author: data.info?.Author || null }
  } catch { return { title: path.basename(filePath, '.pdf'), author: null } }
}

export async function importFile(filePath: string): Promise<Document> {
  const id = randomUUID()
  const ext = path.extname(filePath).toLowerCase()
  const type: Document['type'] = ext === '.pdf' ? 'pdf' : 'epub'
  const destDir = path.join(docsDir(), id)
  fs.mkdirSync(destDir)
  const destPath = path.join(destDir, path.basename(filePath))
  fs.copyFileSync(filePath, destPath)
  const meta = type === 'pdf' ? await extractPdfMetadata(filePath) : { title: path.basename(filePath, ext), author: null }
  const doc: Document = { id, title: meta.title, author: meta.author, type, sourcePath: filePath, storedPath: destPath, language: 'mixed', addedAt: Date.now(), lastOpenedAt: null, readingPositionJson: null }
  insertDocument(doc)
  return doc
}

export function importUrl(url: string, title?: string): Document {
  const doc: Document = { id: randomUUID(), title: title || new URL(url).hostname, author: null, type: 'url', sourcePath: url, storedPath: null, language: 'mixed', addedAt: Date.now(), lastOpenedAt: null, readingPositionJson: null }
  insertDocument(doc)
  return doc
}
