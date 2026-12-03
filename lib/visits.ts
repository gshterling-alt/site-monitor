import { getFirestore } from './firebase'
import { createHash } from 'crypto'
import type { Visit, DayStats } from './types'

const COLLECTION = 'site_visits'
const TZ = 'Asia/Jerusalem'

function getDateKey(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(date)
}

export function hashIp(ip: string): string {
  return createHash('md5').update(ip + (process.env.HASH_SALT ?? 'salt')).digest('hex').slice(0, 12)
}

export async function saveVisit(data: {
  path: string
  userAgent: string
  ip: string
  visitType: Visit['visitType']
  botName?: string
  site: string
}): Promise<void> {
  const db = getFirestore()
  const visitorId = hashIp(data.ip)
  const dateKey = getDateKey()

  // check if returning
  const prev = await db.collection(COLLECTION)
    .where('visitorId', '==', visitorId)
    .where('dateKey', '<', dateKey)
    .limit(1)
    .get()

  const visit: Omit<Visit, 'id'> = {
    timestamp: new Date().toISOString(),
    dateKey,
    path: data.path,
    visitType: data.visitType,
    botName: data.botName,
    userAgent: data.userAgent,
    visitorId,
    isReturning: !prev.empty,
    site: data.site,
  }

  await db.collection(COLLECTION).add(visit)
}

export async function getVisitsForDate(dateKey: string): Promise<Visit[]> {
  const db = getFirestore()
  const snap = await db.collection(COLLECTION)
    .where('dateKey', '==', dateKey)
    .orderBy('timestamp', 'desc')
    .get()

  return snap.docs.map(d => ({ id: d.id, ...d.data() } as Visit))
}

export async function getRecentVisits(limit = 20): Promise<Visit[]> {
  const db = getFirestore()
  const snap = await db.collection(COLLECTION)
    .orderBy('timestamp', 'desc')
    .limit(limit)
    .get()

  return snap.docs.map(d => ({ id: d.id, ...d.data() } as Visit))
}

export async function getDayStats(dateKey: string): Promise<DayStats> {
  const visits = await getVisitsForDate(dateKey)

  const pathCounts: Record<string, number> = {}
  const botCounts: Record<string, number> = {}
  let humans = 0, bots = 0, returning = 0

  for (const v of visits) {
    pathCounts[v.path] = (pathCounts[v.path] ?? 0) + 1
    if (v.visitType === 'ai_bot') {
      bots++
      const name = v.botName ?? 'Unknown Bot'
      botCounts[name] = (botCounts[name] ?? 0) + 1
    } else {
      humans++
    }
    if (v.isReturning) returning++
  }

  const topPaths = Object.entries(pathCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([path, count]) => ({ path, count }))

  const botBreakdown = Object.entries(botCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => ({ name, count }))

  return {
    date: dateKey,
    total: visits.length,
    humans,
    bots,
    topPaths,
    botBreakdown,
    returningVisitors: returning,
  }
}
