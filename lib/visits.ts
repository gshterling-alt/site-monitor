import { addVisit, getByDate, getRecent, hashIp, dateKey } from './store'
import { classifyVisit } from './classifier'
import { recordAggregate } from './aggregates'
import { checkVisitorIP } from './ip-ranges'
import type { Visit, DayStats, AccessResult } from './types'

export async function logVisit(params: {
  path: string
  userAgent: string
  ip: string
  site: string
  visitorIp?: string
}): Promise<Visit> {
  // Layer 1 (robots.txt) + Layer 2 (UA pattern) — synchronous, no I/O
  let { type, botName, botCategory, detectionLayer, detectionMethod } = classifyVisit(params.userAgent)

  // Layer 3: IP-based fallback — catches AI agents with human-like UA (e.g. Gemini headless Chrome)
  if (type === 'human') {
    const checkIp = params.visitorIp || params.ip
    if (checkIp && checkIp !== '0.0.0.0' && !checkIp.includes(':')) {
      const ipCompany = await checkVisitorIP(checkIp)
      if (ipCompany) {
        type = 'ai_bot'
        botName = `${ipCompany} (IP)`
        botCategory = 'ai'
        detectionLayer = 3
        detectionMethod = 'ip_range'
      }
    }
  }

  const accessResult: AccessResult = type === 'ai_bot' ? 'blocked' : 'approved'

  // Server-side middlewares report on the visitor's behalf, so params.ip is their
  // server; visitorIp is the real visitor. The browser tracker sends only params.ip.
  const visitorId = hashIp(params.visitorIp || params.ip)
  const dk = dateKey()

  const existing = await getByDate(dk)
  const isReturning = existing.some(v => v.visitorId === visitorId)

  const visit = await addVisit({
    timestamp: new Date().toISOString(),
    dateKey: dk,
    path: params.path,
    visitType: type,
    botName,
    botCategory,
    userAgent: params.userAgent,
    visitorId,
    isReturning,
    site: params.site,
    accessResult,
    detectionLayer,
    detectionMethod,
  })
  try { await recordAggregate(visit) } catch (e) { console.error('[aggregate]', e) }
  return visit
}

export async function recentVisits(limit = 50): Promise<Visit[]> {
  return getRecent(limit)
}

export async function statsForDate(dk: string): Promise<DayStats> {
  const visits = await getByDate(dk)
  const pathCounts: Record<string, number> = {}
  const botCounts: Record<string, number> = {}
  let humans = 0, bots = 0, returning = 0

  for (const v of visits) {
    pathCounts[v.path] = (pathCounts[v.path] ?? 0) + 1
    if (v.visitType === 'ai_bot') {
      bots++
      const n = v.botName ?? 'Unknown Bot'
      botCounts[n] = (botCounts[n] ?? 0) + 1
    } else { humans++ }
    if (v.isReturning) returning++
  }

  return {
    date: dk,
    total: visits.length,
    humans,
    bots,
    topPaths: Object.entries(pathCounts).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([path, count]) => ({ path, count })),
    botBreakdown: Object.entries(botCounts).sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count })),
    returningVisitors: returning,
  }
}
