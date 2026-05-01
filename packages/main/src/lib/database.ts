import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import type { App } from 'electron'

const _require = createRequire(fileURLToPath(import.meta.url))

let db: any = null

export function initDb(app: App): void {
  if (db) return
  const Database = _require('better-sqlite3')
  const dbPath = path.join(app.getPath('userData'), 'library.db')
  db = new Database(dbPath)
  db.pragma('journal_mode = WAL')
  db.exec(`
    CREATE TABLE IF NOT EXISTS documents (
      id                TEXT PRIMARY KEY,
      title             TEXT NOT NULL,
      author            TEXT,
      type              TEXT NOT NULL CHECK(type IN ('pdf','epub','url')),
      source_path       TEXT NOT NULL,
      stored_path       TEXT,
      language          TEXT NOT NULL DEFAULT 'mixed',
      added_at          INTEGER NOT NULL,
      last_opened_at    INTEGER,
      reading_position  TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_docs_last_opened ON documents(last_opened_at DESC);
  `)
}

export function getDb(): any {
  if (!db) throw new Error('Database not initialized')
  return db
}
