export type VisitType = 'human' | 'ai_bot'

export interface Visit {
  id?: string
  timestamp: string        // ISO string
  dateKey: string          // YYYY-MM-DD (Asia/Jerusalem)
  path: string
  visitType: VisitType
  botName?: string         // e.g. "GPTBot" if ai_bot
  userAgent: string
  visitorId: string        // hashed IP
  isReturning: boolean
  site: string             // monitored site URL
}

export interface DayStats {
  date: string
  total: number
  humans: number
  bots: number
  topPaths: { path: string; count: number }[]
  botBreakdown: { name: string; count: number }[]
  returningVisitors: number
}
