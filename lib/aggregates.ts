import { Redis } from '@upstash/redis'
import type { MonthRow, Visit } from './types'
import { hostOf } from './site'

const redis = Redis.fromEnv()

/** Requests from the same visitor + bot within this gap belong to one session. */
export const SESSION_GAP_SEC = 30 * 60

/**
 * Long-term monthly counters per site. Raw visits are capped at 10,000 across all
 * sites, so monthly reports and forecasts read from these counters instead.
 */
export async function recordAggregate(v: Visit): Promise<void> {
  if (!v.site) return
  const host = hostOf(v.site)
  const month = v.dateKey.slice(0, 7)
  const key = `sm:agg:${host}`

  if (v.visitType !== 'ai_bot') {
    await redis.hincrby(key, `${month}|humans`, 1)
    return
  }

  const now = Date.parse(v.timestamp)
  const sessKey = `sm:sess:${host}:${v.visitorId}:${v.botName ?? 'bot'}`
  const last = await redis.get<number>(sessKey)
  await redis.set(sessKey, now, { ex: SESSION_GAP_SEC })

  const name = v.botName ?? 'Unknown Bot'
  const cat  = v.botCategory ?? 'other'

  // Track first-seen date per bot (only set if key doesn't exist)
  const firstSeenKey = `${name}|firstSeen`
  const existing = await redis.hget<string>(key, firstSeenKey)
  if (!existing) {
    await redis.hset(key, { [firstSeenKey]: v.timestamp })
  }

  const p = redis.pipeline()
  p.hincrby(key, `${month}|bots`, 1)
  p.hincrby(key, `${month}|bot|${name}`, 1)
  p.hincrby(key, `${month}|cat|${cat}`, 1)
  if (v.path.startsWith('[חסום]')) p.hincrby(key, `${month}|blocked`, 1)
  if (last == null) p.hincrby(key, `${month}|botSess`, 1)
  else p.hincrby(key, `${month}|botSec`, Math.max(0, Math.round((now - last) / 1000)))
  await p.exec()
}

export async function monthlyAggregates(site: string): Promise<MonthRow[]> {
  const raw = await redis.hgetall<Record<string, string>>(`sm:agg:${hostOf(site)}`)
  const months = new Map<string, MonthRow>()
  for (const [field, val] of Object.entries(raw ?? {})) {
    if (field.includes('|firstSeen')) continue
    const parts = field.split('|')
    const month = parts[0]
    const metric = parts.slice(1).join('|')
    if (!/^\d{4}-\d{2}$/.test(month)) continue
    const row = months.get(month) ?? { month, humans: 0, bots: 0, botSeconds: 0, blocked: 0, byBot: {}, byCategory: {} }
    const n = Number(val) || 0
    if (metric === 'humans') row.humans = n
    else if (metric === 'bots') row.bots = n
    else if (metric === 'botSec') row.botSeconds = n
    else if (metric === 'blocked') row.blocked = n
    else if (metric.startsWith('bot|')) { row.byBot![metric.slice(4)] = n }
    else if (metric.startsWith('cat|')) { row.byCategory![metric.slice(4)] = n }
    months.set(month, row)
  }
  return [...months.values()].sort((a, b) => a.month.localeCompare(b.month))
}

/** Returns Map<botName, firstSeenISO> for a given site. */
export async function botFirstSeenMap(site: string): Promise<Map<string, string>> {
  const raw = await redis.hgetall<Record<string, string>>(`sm:agg:${hostOf(site)}`)
  const out = new Map<string, string>()
  for (const [field, val] of Object.entries(raw ?? {})) {
    if (!field.endsWith('|firstSeen')) continue
    const name = field.replace(/\|firstSeen$/, '')
    out.set(name, val)
  }
  return out
}
