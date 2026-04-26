import { safeStorage } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import type { AppSettings } from './types.js'

const DEFAULT: AppSettings = {
  tts: { engine: 'openai', language: 'fa-IR', voiceId: 'alloy', speed: 1.0, pitch: 0 },
  apiKeys: { google: '', azure: '', azureRegion: 'eastus', openai: '' },
  reader: { fontSize: 16, lineHeight: 1.6, theme: 'light' },
}

let configDir: string | null = null

export function initSettings(userDataPath: string): void {
  configDir = path.join(userDataPath, 'config')
  if (!fs.existsSync(configDir)) fs.mkdirSync(configDir, { recursive: true })
}

function settingsFile(): string {
  return path.join(configDir!, 'settings.json')
}

function keysFile(): string {
  return path.join(configDir!, 'keys.json')
}

function readJson<T>(file: string, fallback: T): T {
  try { return JSON.parse(fs.readFileSync(file, 'utf-8')) as T } catch { return fallback }
}

function writeJson(file: string, data: unknown): void {
  fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf-8')
}

export function getSettings(): AppSettings {
  return readJson(settingsFile(), DEFAULT)
}

export function updateSettings(patch: Partial<AppSettings>): void {
  writeJson(settingsFile(), { ...getSettings(), ...patch })
}

export function setApiKey(engine: string, key: string, extra?: Record<string, string>): void {
  if (!key) return
  const keys = readJson<Record<string, string>>(keysFile(), {})
  keys[engine] = safeStorage.encryptString(key).toString('base64')
  writeJson(keysFile(), keys)
  if (extra) {
    const s = getSettings()
    writeJson(settingsFile(), { ...s, apiKeys: { ...s.apiKeys, ...extra } })
  }
}

export function getDecryptedKey(engine: string): string {
  const keys = readJson<Record<string, string>>(keysFile(), {})
  const enc = keys[engine]
  if (!enc) return ''
  try { return safeStorage.decryptString(Buffer.from(enc, 'base64')) } catch { return '' }
}
