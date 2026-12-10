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

export interface Client {
  token: string
  name: string
  site: string             // monitored site URL (matched by hostname)
  pricePerVisit: number    // price per non-human visit
  currency: string         // e.g. "₪"
  createdAt: string        // ISO string
}

export interface BotRow {
  name: string
  visits: number
  sessions: number
  seconds: number          // estimated time on site (sum of session spans)
}

export interface MonthRow {
  month: string            // YYYY-MM
  humans: number
  bots: number
  botSeconds: number
}

export interface ClientSummary {
  client: { name: string; site: string; pricePerVisit: number; currency: string }
  range: { from: string; to: string; days: number }
  totals: {
    total: number
    humans: number
    bots: number
    botSessions: number
    botSeconds: number
    uniqueVisitors: number
    returningPct: number
  }
  previous: { total: number; humans: number; bots: number }
  daily: { date: string; humans: number; bots: number }[]
  bots: BotRow[]
  topPaths: { path: string; count: number }[]
  topBotPaths: { path: string; count: number }[]
  monthly: MonthRow[]
  recent: { timestamp: string; path: string; visitType: VisitType; botName?: string; isReturning: boolean }[]
}
