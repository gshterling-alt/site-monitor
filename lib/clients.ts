import { Redis } from '@upstash/redis'
import { randomBytes } from 'crypto'
import type { BotRow, Client, ClientSummary, MonthRow, Visit } from './types'
import { getAll, dateKey } from './store'
import { hostOf } from './site'
import { SESSION_GAP_SEC } from './aggregates'

export { hostOf }

const redis = Redis.fromEnv()
const KEY = 'sm:clients'

// ── CRUD ─────────────────────────────────────────────────────────────────────

export async function createClient(input: {
  name: string; site: string; pricePerVisit?: number; currency?: string
}): Promise<Client> {
  const client: Client = {
    token: randomBytes(16).toString('base64url'),
    name: input.name.trim(),
    site: input.site.trim().replace(/\/+$/, ''),
    pricePerVisit: Math.max(0, Number(input.pricePerVisit) || 0),
    currency: (input.currency ?? '₪').trim() || '₪',
    createdAt: new Date().toISOString(),
  }
  await redis.hset(KEY, { [client.token]: client })
  return client
}

export async function updateClient(token: string, patch: Partial<Pick<Client, 'name' | 'pricePerVisit' | 'currency'>>): Promise<Client | null> {
  const c = await getClient(token)
  if (!c) return null
  const next: Client = {
    ...c,
    ...(patch.name?.trim() ? { name: patch.name.trim() } : {}),
    ...(patch.pricePerVisit != null ? { pricePerVisit: Math.max(0, Number(patch.pricePerVisit) || 0) } : {}),
    ...(patch.currency?.trim() ? { currency: patch.currency.trim() } : {}),
  }
  await redis.hset(KEY, { [token]: next })
  return next
}

export async function updateClientAuth(token: string, patch: { passwordHash?: string; apiKey?: string }): Promise<Client | null> {
  const c = await getClient(token)
  if (!c) return null
  const next: Client = { ...c, ...patch }
  await redis.hset(KEY, { [token]: next })
  return next
}

export async function resetClientPassword(token: string): Promise<Client | null> {
  const c = await getClient(token)
  if (!c) return null
  const next: Client = { ...c, passwordHash: undefined }
  // Remove passwordHash key
  const { passwordHash: _, ...rest } = next
  await redis.hset(KEY, { [token]: rest })
  return rest as Client
}

export async function listClients(): Promise<Client[]> {
  const all = await redis.hgetall<Record<string, Client>>(KEY)
  return Object.values(all ?? {}).map(withDefaults).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export async function getClient(token: string): Promise<Client | null> {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) return null
  const c = await redis.hget<Client>(KEY, token)
  return c ? withDefaults(c) : null
}

export async function getClientByHost(host: string): Promise<Client | null> {
  const all = await listClients()
  const h = hostOf(host)
  return all.find(c => hostOf(c.site) === h) ?? null
}

export async function deleteClient(token: string): Promise<void> {
  await redis.hdel(KEY, token)
}

function withDefaults(c: Client): Client {
  return { ...c, pricePerVisit: c.pricePerVisit ?? 0, currency: c.currency ?? '₪' }
}

// ── Data ─────────────────────────────────────────────────────────────────────

export async function visitsForSite(site: string): Promise<Visit[]> {
  const host = hostOf(site)
  const all = await getAll()
  return all.filter(v => v.site && hostOf(v.site) === host)
}

/** Date keys (YYYY-MM-DD, Asia/Jerusalem) for the last `days` days, oldest first. */
export function lastDays(days: number, end = new Date()): string[] {
  const out: string[] = []
  for (let i = days - 1; i >= 0; i--) out.push(dateKey(new Date(end.getTime() - i * 86_400_000)))
  return [...new Set(out)]
}

/**
 * Per-bot visits, sessions and estimated time on site. Requests from the same
 * visitor + bot less than SESSION_GAP_SEC apart form one session; a session's
 * time is the span from its first to its last request (a single hit counts 0s).
 */
export function botBreakdown(visits: Visit[], firstSeenMap?: Map<string, string>): BotRow[] {
  const groups = new Map<string, Visit[]>()
  for (const v of visits) {
    if (v.visitType !== 'ai_bot') continue
    const k = `${v.botName ?? 'Unknown Bot'}|${v.visitorId}`
    const g = groups.get(k)
    if (g) g.push(v); else groups.set(k, [v])
  }
  const rows = new Map<string, BotRow>()
  for (const [k, g] of groups) {
    const name = k.split('|')[0]
    const category = g[0].botCategory
    const row = rows.get(name) ?? { name, category, visits: 0, sessions: 0, seconds: 0 }
    const ts = g.map(v => Date.parse(v.timestamp)).sort((a, b) => a - b)
    let start = ts[0], prev = ts[0]
    row.sessions++
    for (const t of ts.slice(1)) {
      if (t - prev > SESSION_GAP_SEC * 1000) { row.seconds += (prev - start) / 1000; row.sessions++; start = t }
      prev = t
    }
    row.seconds += (prev - start) / 1000
    row.visits += g.length
    if (!row.category && category) row.category = category
    rows.set(name, row)
  }
  return [...rows.values()]
    .map(r => ({
      ...r,
      seconds: Math.round(r.seconds),
      firstSeen: firstSeenMap?.get(r.name),
    }))
    .sort((a, b) => b.visits - a.visits)
}

/** Monthly rows: long-term counters merged with whatever raw visits still exist. */
export function mergeMonthly(agg: MonthRow[], visits: Visit[]): MonthRow[] {
  const raw = new Map<string, MonthRow>()
  const byMonth = new Map<string, Visit[]>()
  for (const v of visits) {
    const m = v.dateKey.slice(0, 7)
    const arr = byMonth.get(m); if (arr) arr.push(v); else byMonth.set(m, [v])
  }
  for (const [month, vs] of byMonth) {
    const bots = botBreakdown(vs)
    const byBot: Record<string, number> = {}
    const byCategory: Record<string, number> = {}
    for (const b of bots) {
      byBot[b.name] = b.visits
      if (b.category) byCategory[b.category] = (byCategory[b.category] ?? 0) + b.visits
    }
    raw.set(month, {
      month,
      humans: vs.filter(v => v.visitType !== 'ai_bot').length,
      bots: vs.length - vs.filter(v => v.visitType !== 'ai_bot').length,
      botSeconds: bots.reduce((s, b) => s + b.seconds, 0),
      blocked: vs.filter(v => v.path.startsWith('[חסום]')).length,
      byBot,
      byCategory,
    })
  }
  const out = new Map(raw)
  for (const a of agg) {
    const r = out.get(a.month)
    out.set(a.month, r ? {
      month: a.month,
      humans: Math.max(a.humans, r.humans),
      bots: Math.max(a.bots, r.bots),
      botSeconds: Math.max(a.botSeconds, r.botSeconds),
      blocked: Math.max(a.blocked ?? 0, r.blocked ?? 0),
      byBot: { ...a.byBot, ...r.byBot },
      byCategory: { ...a.byCategory, ...r.byCategory },
    } : a)
  }
  return [...out.values()].sort((a, b) => a.month.localeCompare(b.month))
}

function countBy(vs: Visit[], key: (v: Visit) => string) {
  const o: Record<string, number> = {}
  for (const v of vs) o[key(v)] = (o[key(v)] ?? 0) + 1
  return Object.entries(o).sort((a, b) => b[1] - a[1])
}

export function summarize(client: Client, siteVisits: Visit[], agg: MonthRow[], days: number, firstSeenMap?: Map<string, string>): ClientSummary {
  const keys = lastDays(days)
  const inRange = new Set(keys)
  const prevKeys = new Set(lastDays(days, new Date(Date.now() - days * 86_400_000)))

  const visits = siteVisits.filter(v => inRange.has(v.dateKey))
  const prev = siteVisits.filter(v => prevKeys.has(v.dateKey))
  const humansV = visits.filter(v => v.visitType !== 'ai_bot')
  const botsV = visits.filter(v => v.visitType === 'ai_bot')
  const blockedV = visits.filter(v => v.path.startsWith('[חסום]'))

  const daily = new Map(keys.map(k => [k, { date: k, humans: 0, bots: 0, blocked: 0 }]))
  for (const v of visits) {
    const d = daily.get(v.dateKey)!
    if (v.path.startsWith('[חסום]')) d.blocked++
    else if (v.visitType === 'ai_bot') d.bots++
    else d.humans++
  }

  // Hourly distribution (0–23)
  const hourlyMap = new Map<number, { hour: number; humans: number; bots: number }>()
  for (let h = 0; h < 24; h++) hourlyMap.set(h, { hour: h, humans: 0, bots: 0 })
  for (const v of visits) {
    const h = new Date(v.timestamp).getHours()
    const slot = hourlyMap.get(h)!
    if (v.visitType === 'ai_bot') slot.bots++; else slot.humans++
  }

  // Heatmap: weekday × hour
  const heatMap = new Map<string, { weekday: number; hour: number; humans: number; bots: number }>()
  for (const v of visits) {
    const d = new Date(v.timestamp)
    const weekday = d.getDay()
    const hour = d.getHours()
    const k = `${weekday}:${hour}`
    const slot = heatMap.get(k) ?? { weekday, hour, humans: 0, bots: 0 }
    if (v.visitType === 'ai_bot') slot.bots++; else slot.humans++
    heatMap.set(k, slot)
  }

  // Category totals
  const categoryTotals: Record<string, number> = {}
  for (const v of botsV) {
    const cat = v.botCategory ?? 'other'
    categoryTotals[cat] = (categoryTotals[cat] ?? 0) + 1
  }

  const humanIds = new Set(humansV.map(v => v.visitorId))
  const returningIds = new Set(humansV.filter(v => v.isReturning).map(v => v.visitorId))
  const bots = botBreakdown(visits, firstSeenMap)

  return {
    client: {
      name: client.name, site: client.site,
      pricePerVisit: client.pricePerVisit, currency: client.currency,
      usingDefaultPassword: !client.passwordHash,
    },
    range: { from: keys[0], to: keys[keys.length - 1], days },
    totals: {
      total: visits.length,
      humans: humansV.length,
      bots: botsV.length,
      blocked: blockedV.length,
      botSessions: bots.reduce((s, b) => s + b.sessions, 0),
      botSeconds: bots.reduce((s, b) => s + b.seconds, 0),
      uniqueVisitors: humanIds.size,
      returningPct: humanIds.size ? Math.round((returningIds.size / humanIds.size) * 100) : 0,
    },
    previous: {
      total: prev.length,
      humans: prev.filter(v => v.visitType !== 'ai_bot').length,
      bots: prev.filter(v => v.visitType === 'ai_bot').length,
    },
    daily: [...daily.values()],
    bots,
    topPaths: countBy(humansV, v => v.path).slice(0, 10).map(([path, count]) => ({ path, count })),
    topBotPaths: countBy(botsV, v => v.path).slice(0, 10).map(([path, count]) => ({ path, count })),
    monthly: mergeMonthly(agg, siteVisits),
    recent: visits.slice(0, 100).map(v => ({
      timestamp: v.timestamp, path: v.path, visitType: v.visitType,
      botName: v.botName, botCategory: v.botCategory, isReturning: v.isReturning,
    })),
    categoryTotals: categoryTotals as Record<import('./types').BotCategory, number>,
    hourly: [...hourlyMap.values()].sort((a, b) => a.hour - b.hour),
    heatmap: [...heatMap.values()],
  }
}

export function parseDays(raw: string | null): number {
  const n = Number(raw)
  return [1, 7, 30, 90].includes(n) ? n : 30
}
