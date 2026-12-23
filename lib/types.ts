export type VisitType = 'human' | 'ai_bot'
export type BotCategory = 'ai' | 'search' | 'social' | 'seo' | 'other'
export type DetectionLayer = 1 | 2 | 3
export type DetectionMethod = 'robots_txt' | 'ua_pattern' | 'ip_range'
export type AccessResult = 'approved' | 'blocked'

export interface Visit {
  id?: string
  timestamp: string        // ISO string
  dateKey: string          // YYYY-MM-DD (Asia/Jerusalem)
  path: string
  visitType: VisitType
  botName?: string         // e.g. "GPTBot" if ai_bot
  botCategory?: BotCategory
  userAgent: string
  visitorId: string        // hashed IP
  isReturning: boolean
  site: string             // monitored site URL
  // Detection pipeline result (new records only — optional for backward compat)
  accessResult?: AccessResult
  detectionLayer?: DetectionLayer
  detectionMethod?: DetectionMethod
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
  passwordHash?: string    // scrypt hash — absent means use CLIENT_DEFAULT_PASSWORD
  apiKey?: string          // per-client API key for log-visit
}

export interface BotRow {
  name: string
  category?: BotCategory
  visits: number
  sessions: number
  seconds: number          // estimated time on site (sum of session spans)
  firstSeen?: string       // ISO date of first recorded visit
}

export interface MonthRow {
  month: string            // YYYY-MM
  humans: number
  bots: number
  botSeconds: number
  blocked: number          // bots blocked before accessing content
  byBot?: Record<string, number>       // botName → count
  byCategory?: Record<string, number>  // category → count
}

export interface ClientSummary {
  client: { name: string; site: string; pricePerVisit: number; currency: string; usingDefaultPassword?: boolean }
  range: { from: string; to: string; days: number }
  totals: {
    total: number
    humans: number
    bots: number
    blocked: number
    botSessions: number
    botSeconds: number
    uniqueVisitors: number
    returningPct: number
  }
  previous: { total: number; humans: number; bots: number }
  daily: { date: string; humans: number; bots: number; blocked: number }[]
  bots: BotRow[]
  topPaths: { path: string; count: number }[]
  topBotPaths: { path: string; count: number }[]
  monthly: MonthRow[]
  recent: { timestamp: string; path: string; visitType: VisitType; botName?: string; botCategory?: BotCategory; isReturning: boolean; accessResult?: AccessResult; detectionLayer?: DetectionLayer }[]
  categoryTotals?: Record<BotCategory, number>
  hourly?: { hour: number; humans: number; bots: number }[]
  heatmap?: { weekday: number; hour: number; humans: number; bots: number }[]
}

// ── Dev Requests ─────────────────────────────────────────────────────────────

export type RequestStatus   = 'new' | 'in_progress' | 'waiting' | 'done' | 'rejected'
export type RequestType     = 'bug' | 'feature' | 'content' | 'other'
export type RequestPriority = 'low' | 'normal' | 'urgent'

export interface RequestComment {
  id: string
  author: 'client' | 'admin'
  text: string
  createdAt: string
}

export interface DevRequest {
  id: string
  host: string
  title: string
  description: string
  type: RequestType
  priority: RequestPriority
  pageUrl?: string
  status: RequestStatus
  createdAt: string
  updatedAt: string
  adminEstimate?: string
  comments: RequestComment[]
}
