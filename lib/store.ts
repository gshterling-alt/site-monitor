import fs from 'fs'
import path from 'path'
import { createHash } from 'crypto'
import type { Visit } from './types'

const DATA_DIR  = path.join(process.cwd(), 'data')
const VISITS_FILE = path.join(DATA_DIR, 'visits.json')
const CONFIG_FILE = path.join(DATA_DIR, 'config.json')

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true })
}

// ── Visits ──────────────────────────────────────────────────────────────────

let _visits: Visit[] = []
let _loaded = false

function load() {
  if (_loaded) return
  ensureDir()
  try {
    if (fs.existsSync(VISITS_FILE))
      _visits = JSON.parse(fs.readFileSync(VISITS_FILE, 'utf8'))
  } catch { _visits = [] }
  _loaded = true
}

function persist() {
  ensureDir()
  fs.writeFileSync(VISITS_FILE, JSON.stringify(_visits, null, 2))
}

export function addVisit(v: Omit<Visit, 'id'>): Visit {
  load()
  const visit: Visit = { ...v, id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6) }
  _visits.unshift(visit)
  if (_visits.length > 50_000) _visits = _visits.slice(0, 50_000)
  persist()
  return visit
}

export function getRecent(limit = 50): Visit[] {
  load()
  return _visits.slice(0, limit)
}

export function getAll(): Visit[] {
  load()
  return _visits
}

export function getByDate(dateKey: string): Visit[] {
  load()
  return _visits.filter(v => v.dateKey === dateKey)
}

export function clearAll(): void {
  _visits = []
  persist()
}

// ── Config ───────────────────────────────────────────────────────────────────

interface Config { siteUrl: string; apiKey: string }

function loadConfig(): Config {
  ensureDir()
  try {
    if (fs.existsSync(CONFIG_FILE))
      return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'))
  } catch {}
  const apiKey = createHash('sha256').update(Date.now().toString()).digest('hex').slice(0, 20)
  const cfg: Config = { siteUrl: '', apiKey }
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(cfg, null, 2))
  return cfg
}

export function getConfig(): Config { return loadConfig() }

export function setSiteUrl(siteUrl: string): Config {
  const cfg = { ...loadConfig(), siteUrl }
  ensureDir()
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(cfg, null, 2))
  return cfg
}

// ── Helpers ──────────────────────────────────────────────────────────────────

export function hashIp(ip: string): string {
  return createHash('md5').update(ip + 'sm-salt').digest('hex').slice(0, 10)
}

export function dateKey(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(date)
}
