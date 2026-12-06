import { Redis } from '@upstash/redis'
import { createHash } from 'crypto'
import type { Visit } from './types'

const redis = Redis.fromEnv()

interface Config { siteUrl: string; apiKey: string }

// ── Config ───────────────────────────────────────────────────────────────────

export async function getConfig(): Promise<Config> {
  const cfg = await redis.get<Config>('sm:config')
  if (cfg) return cfg
  const apiKey = createHash('sha256').update(Date.now().toString()).digest('hex').slice(0, 20)
  const newCfg: Config = { siteUrl: '', apiKey }
  await redis.set('sm:config', newCfg)
  return newCfg
}

export async function setSiteUrl(siteUrl: string): Promise<Config> {
  const cfg = await getConfig()
  const updated = { ...cfg, siteUrl }
  await redis.set('sm:config', updated)
  return updated
}

// ── Visits ───────────────────────────────────────────────────────────────────

export async function addVisit(v: Omit<Visit, 'id'>): Promise<Visit> {
  const visit: Visit = {
    ...v,
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
  }
  await redis.lpush('sm:visits', visit)
  await redis.ltrim('sm:visits', 0, 9999)
  return visit
}

export async function getRecent(limit = 50): Promise<Visit[]> {
  return redis.lrange<Visit>('sm:visits', 0, limit - 1)
}

export async function getAll(): Promise<Visit[]> {
  return redis.lrange<Visit>('sm:visits', 0, 9999)
}

export async function getByDate(dk: string): Promise<Visit[]> {
  const all = await getAll()
  return all.filter(v => v.dateKey === dk)
}

export async function clearAll(): Promise<void> {
  await redis.del('sm:visits')
}

// ── Helpers ──────────────────────────────────────────────────────────────────

export function hashIp(ip: string): string {
  return createHash('md5').update(ip + 'sm-salt').digest('hex').slice(0, 10)
}

export function dateKey(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(date)
}
