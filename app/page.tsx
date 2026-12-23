'use client'

import { useEffect, useState, useCallback } from 'react'
import type { Visit, DayStats, DevRequest, RequestStatus } from '@/lib/types'
import ClientsPanel from '@/components/ClientsPanel'

const todayKey = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(new Date())

const COMPANY_COLORS: Record<string, string> = {
  'OpenAI':             '#10a37f',
  'ChatGPT':            '#10a37f',
  'OpenAI SearchBot':   '#10a37f',
  'Anthropic':          '#c97d2a',
  'Claude Code':        '#c97d2a',
  'ClaudeBot':          '#c97d2a',
  'Google':             '#4285f4',
  'Google Gemini':      '#4285f4',
  'Googlebot':          '#34a853',
  'Google Cloud':       '#fbbc04',
  'Perplexity':         '#20b2aa',
  'Microsoft Copilot':  '#00a4ef',
  'Bingbot (Microsoft)':'#00a4ef',
  'MSNBot (Microsoft)': '#00a4ef',
  'Meta AI':            '#0082fb',
  'Cohere':             '#39c5c8',
  'xAI Grok':           '#1da1f2',
  'ByteDance':          '#fe2c55',
  'Amazon':             '#ff9900',
  'You.com':            '#a855f7',
  'Diffbot':            '#e879f9',
  'Yandex':             '#ff0000',
  'Baidu':              '#2932e1',
  'DuckDuckGo':         '#de5833',
  'Apple':              '#888888',
  'Twitter/X':          '#1da1f2',
  'LinkedIn':           '#0077b5',
  'IP Detection':       '#8b5cf6',
}

function botToCompany(botName: string | undefined): string {
  if (!botName) return 'אחר'
  const n = botName.toLowerCase()
  if (/openai|gptbot|chatgpt|oai.search/.test(n)) return 'OpenAI'
  if (/anthropic|claude/.test(n)) return 'Anthropic'
  if (/google.gemini|google.extended/.test(n)) return 'Google Gemini'
  if (/googlebot/.test(n)) return 'Googlebot'
  if (/google cloud/i.test(n)) return 'Google Cloud'
  if (/perplexity/.test(n)) return 'Perplexity'
  if (/copilot/.test(n)) return 'Microsoft Copilot'
  if (/bingbot|msnbot/.test(n)) return 'Microsoft Bing'
  if (/meta|facebook/.test(n)) return 'Meta'
  if (/cohere/.test(n)) return 'Cohere'
  if (/xai|grok/.test(n)) return 'xAI Grok'
  if (/bytedance|bytespider/.test(n)) return 'ByteDance'
  if (/amazon/.test(n)) return 'Amazon'
  if (/you\.com/.test(n)) return 'You.com'
  if (/diffbot/.test(n)) return 'Diffbot'
  if (/ip\)/.test(n)) return 'IP Detection'
  if (/yandex/.test(n)) return 'Yandex'
  if (/baidu/.test(n)) return 'Baidu'
  if (/duckduck/.test(n)) return 'DuckDuckGo'
  if (/apple/.test(n)) return 'Apple'
  return botName
}

function companyColor(company: string): string {
  for (const [key, color] of Object.entries(COMPANY_COLORS)) {
    if (key.toLowerCase() === company.toLowerCase()) return color
  }
  return '#6b7280'
}

function resolveAccessResult(v: Visit): 'approved' | 'blocked' {
  if (v.accessResult) return v.accessResult
  return v.visitType === 'ai_bot' ? 'blocked' : 'approved'
}

function resolveLayer(v: Visit): 1 | 2 | 3 | undefined {
  if (v.detectionLayer) return v.detectionLayer
  if (v.visitType !== 'ai_bot') return undefined
  if (v.botCategory === 'search') return 1
  if (v.botName?.includes('(IP)')) return 3
  return 2
}

function layerLabel(layer: number | undefined): string {
  if (layer === 1) return 'L1 · Robots.txt'
  if (layer === 3) return 'L3 · IP Range'
  return 'L2 · UA Pattern'
}

export default function Dashboard() {
  const [filterUrl,   setFilterUrl]   = useState('')
  const [apiKey,      setApiKey]      = useState('')
  const [allVisits,   setAllVisits]   = useState<Visit[]>([])
  const [stats,       setStats]       = useState<DayStats | null>(null)
  const [lastUpdate,  setLastUpdate]  = useState('')
  const [tab,         setTab]         = useState<'live' | 'blocked' | 'clients' | 'requests' | 'setup'>('live')
  const [dateFilter,  setDateFilter]  = useState<string>('')
  const [requests,    setRequests]    = useState<DevRequest[]>([])
  const [expandedReq, setExpandedReq] = useState<string | null>(null)
  const [replyText,   setReplyText]   = useState<Record<string, string>>({})
  const [sendingReply, setSendingReply] = useState<string | null>(null)

  const fetchData = useCallback(async () => {
    const visitsUrl = dateFilter
      ? `/api/visits?date=${dateFilter}`
      : '/api/visits?limit=200'
    const [vr, sr, keyr] = await Promise.all([
      fetch(visitsUrl),
      fetch(`/api/stats?date=${todayKey()}`),
      fetch('/api/set-site'),
    ])
    if (vr.ok)   setAllVisits((await vr.json()).visits)
    if (sr.ok)   setStats(await sr.json())
    if (keyr.ok) setApiKey((await keyr.json()).apiKey ?? '')
    setLastUpdate(new Date().toLocaleTimeString('he-IL'))
  }, [dateFilter])

  const fetchRequests = useCallback(async () => {
    const r = await fetch('/api/admin/requests')
    if (r.ok) setRequests((await r.json()).requests)
  }, [])

  useEffect(() => {
    if (tab === 'requests') fetchRequests()
  }, [tab, fetchRequests])

  useEffect(() => {
    fetchData()
    const id = setInterval(fetchData, 10_000)
    return () => clearInterval(id)
  }, [fetchData])

  const visits = filterUrl.trim()
    ? allVisits.filter(v => v.site.includes(filterUrl.trim()))
    : allVisits

  const monitorUrl = 'https://site-monitor-gules.vercel.app'

  const snippetMiddleware = `// middleware.ts — Next.js
import { NextRequest, NextResponse } from 'next/server'
const MONITOR = '${monitorUrl}'
const API_KEY = '${apiKey}'
export async function middleware(req: NextRequest) {
  try {
    const res = await fetch(\`\${MONITOR}/api/log-visit\`, {
      method: 'POST', keepalive: true,
      signal: AbortSignal.timeout(3000),
      headers: { 'Content-Type': 'application/json', 'x-api-key': API_KEY },
      body: JSON.stringify({
        path: req.nextUrl.pathname,
        userAgent: req.headers.get('user-agent') ?? '',
        site: req.nextUrl.origin,
        visitorIp: req.headers.get('x-forwarded-for')?.split(',')[0] ?? '',
      }),
    })
    if (res.ok) {
      const { blocked } = await res.json()
      if (blocked) return new NextResponse('Access Denied', { status: 403 })
    }
  } catch {}
  return NextResponse.next()
}
export const config = { matcher: ['/((?!_next|favicon.ico|api).*)'] }`

  const snippetScript = `<!-- Vite / React — index.html -->
<script src="${monitorUrl}/api/tracker.js" async></script>`

  return (
    <main className="max-w-4xl mx-auto p-5 space-y-5" dir="rtl">

      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-blue-400">🔍 Site Monitor</h1>
        <div className="flex items-center gap-3">
          {lastUpdate && <span className="text-xs text-gray-500">עדכון: {lastUpdate}</span>}
          <button onClick={async () => {
            await fetch('/api/admin/logout', { method: 'POST' })
            window.location.href = '/entry'
          }} className="text-xs text-gray-400 hover:text-white bg-gray-800 hover:bg-gray-700 px-3 py-1.5 rounded-lg transition-colors">
            יציאה ↩
          </button>
        </div>
      </div>

      {/* Filter input */}
      <div className="bg-gray-900 rounded-xl p-4 border border-gray-800 space-y-2">
        <label className="text-sm text-gray-400">סנן לפי אתר</label>
        <div className="flex gap-2">
          <input
            type="text" value={filterUrl} dir="ltr"
            onChange={e => setFilterUrl(e.target.value)}
            placeholder="https://alias-game.vercel.app  (ריק = הכל)"
            className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500"
          />
          {filterUrl && (
            <button onClick={() => setFilterUrl('')}
              className="bg-gray-700 hover:bg-gray-600 text-white px-4 py-2 rounded-lg text-sm">
              הצג הכל
            </button>
          )}
        </div>
        {filterUrl.trim() && (
          <p className="text-xs text-blue-400">
            מציג {visits.length} כניסות מתוך {allVisits.length} לאתר: {filterUrl.trim()}
          </p>
        )}
      </div>

      {/* Stats — Detection Pipeline Results */}
      {(() => {
        const approved  = visits.filter(v => resolveAccessResult(v) === 'approved').length
        const blockedL1 = visits.filter(v => resolveAccessResult(v) === 'blocked' && resolveLayer(v) === 1).length
        const blockedL2 = visits.filter(v => resolveAccessResult(v) === 'blocked' && resolveLayer(v) === 2).length
        const blockedL3 = visits.filter(v => resolveAccessResult(v) === 'blocked' && resolveLayer(v) === 3).length
        const totalBlocked = blockedL1 + blockedL2 + blockedL3
        return (
          <div className="grid grid-cols-6 gap-3">
            <Stat label="✅ אושרו"            value={approved}      color="green" />
            <Stat label="🚫 שכבה 1 — Robots" value={blockedL1}      color="blue" />
            <Stat label="🚫 שכבה 2 — UA"     value={blockedL2}      color="yellow" />
            <Stat label="🚫 שכבה 3 — IP"     value={blockedL3}      color="purple" />
            <Stat label="🚫 סה״כ חסומים"     value={totalBlocked}   color="red" />
            <Stat label="סה״כ כניסות"         value={visits.length}  color="gray" />
          </div>
        )
      })()}

      {/* Date filter */}
      <div className="flex items-center gap-3">
        <label className="text-sm text-gray-400 shrink-0">סנן לפי יום:</label>
        <input
          type="date" value={dateFilter} dir="ltr"
          onChange={e => setDateFilter(e.target.value)}
          className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-blue-500"
        />
        {dateFilter && (
          <button onClick={() => setDateFilter('')}
            className="bg-gray-700 hover:bg-gray-600 text-white px-3 py-1.5 rounded-lg text-sm">
            הצג הכל
          </button>
        )}
        {dateFilter && (
          <span className="text-xs text-blue-400">מציג כל הכניסות מ-{dateFilter}</span>
        )}
        {!dateFilter && (
          <span className="text-xs text-gray-500">מציג 200 אחרונים</span>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-gray-800 pb-0">
        {(['live', 'blocked', 'clients', 'requests', 'setup'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm rounded-t-lg transition-colors ${
              tab === t
                ? t === 'blocked' ? 'bg-red-950 text-red-300 border-b-2 border-red-500'
                  : t === 'requests' ? 'bg-orange-950 text-orange-300 border-b-2 border-orange-500'
                  : 'bg-gray-800 text-white'
                : 'text-gray-500 hover:text-gray-300'
            }`}>
            {t === 'live'     ? '📡 כניסות חיות'
              : t === 'blocked'  ? `⛔ חסומים (${visits.filter(v => resolveAccessResult(v) === 'blocked').length})`
              : t === 'clients'  ? '👥 לקוחות'
              : t === 'requests' ? `📋 קריאות${requests.filter(r => r.status === 'new').length > 0 ? ` (${requests.filter(r => r.status === 'new').length})` : ''}`
              : '⚙️ חיבור אתר חדש'}
          </button>
        ))}
        <div className="flex-1" />
        <a href={`/api/report?date=${todayKey()}`}
          className="mb-1 bg-green-700 hover:bg-green-600 text-white px-3 py-1.5 rounded-lg text-xs font-medium">
          ⬇ Excel היום
        </a>
        <button onClick={async () => {
          if (!confirm('למחוק את כל הכניסות?')) return
          await fetch('/api/clear', { method: 'POST' })
          fetchData()
        }}
          className="mb-1 mr-1 bg-red-900 hover:bg-red-700 text-white px-3 py-1.5 rounded-lg text-xs font-medium">
          🗑 איפוס
        </button>
        <button onClick={fetchData}
          className="mb-1 mr-1 bg-gray-800 hover:bg-gray-700 text-white px-3 py-1.5 rounded-lg text-xs">
          ↻
        </button>
      </div>

      {/* Live feed */}
      {tab === 'live' && (
        <div className="bg-gray-900 rounded-xl border border-gray-800 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-gray-400 text-xs border-b border-gray-800">
                <th className="text-right px-4 py-2">שעה</th>
                <th className="text-right px-4 py-2">אתר</th>
                <th className="text-right px-4 py-2">נתיב</th>
                <th className="text-right px-4 py-2">תוצאה</th>
                <th className="text-right px-4 py-2">פרטים</th>
              </tr>
            </thead>
            <tbody>
              {visits.length === 0 && (
                <tr><td colSpan={5} className="text-center py-10 text-gray-500 text-xs">
                  {filterUrl ? 'אין כניסות לאתר זה' : 'אין כניסות עדיין'}
                </td></tr>
              )}
              {visits.map((v, i) => {
                const result = resolveAccessResult(v)
                const layer  = resolveLayer(v)
                const isBlocked = result === 'blocked'
                return (
                  <tr key={v.id ?? i} className={`border-b border-gray-800/40 hover:bg-gray-800/30 ${isBlocked ? 'bg-red-950/20' : ''}`}>
                    <td className="px-4 py-2 text-gray-400 text-xs" dir="ltr">
                      {new Date(v.timestamp).toLocaleTimeString('he-IL', { timeZone: 'Asia/Jerusalem' })}
                    </td>
                    <td className="px-4 py-2 text-gray-400 text-xs" dir="ltr">
                      {(() => { try { return new URL(v.site).hostname } catch { return v.site } })()}
                    </td>
                    <td className="px-4 py-2 font-mono text-xs text-blue-300" dir="ltr">{v.path}</td>
                    <td className="px-4 py-2">
                      {isBlocked
                        ? <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
                            layer === 1 ? 'bg-blue-900/50 border border-blue-700/50 text-blue-300'
                            : layer === 3 ? 'bg-purple-900/50 border border-purple-700/50 text-purple-300'
                            : 'bg-yellow-900/50 border border-yellow-700/50 text-yellow-300'
                          }`}>🚫 {layerLabel(layer)}</span>
                        : <span className="inline-flex items-center gap-1 rounded-full bg-green-900/30 border border-green-800/40 px-2 py-0.5 text-xs font-medium text-green-400">✅ אושר</span>
                      }
                    </td>
                    <td className="px-4 py-2 text-xs text-gray-500">
                      {isBlocked ? (v.botName ?? '') : 'אנושי'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Blocked tab */}
      {tab === 'blocked' && (() => {
        const blocked = visits.filter(v => resolveAccessResult(v) === 'blocked')

        const blockedByCompany: Record<string, number> = {}
        blocked.forEach(v => {
          const c = botToCompany(v.botName)
          blockedByCompany[c] = (blockedByCompany[c] ?? 0) + 1
        })
        const sortedBlockedCo = Object.entries(blockedByCompany).sort((a, b) => b[1] - a[1])
        const maxBlocked = sortedBlockedCo[0]?.[1] ?? 1

        const byUA: Record<string, number> = {}
        blocked.forEach(v => {
          const ua = v.userAgent ?? ''
          const label = ua.length > 60 ? ua.slice(0, 60) + '…' : ua
          byUA[label] = (byUA[label] ?? 0) + 1
        })

        return (
          <div className="space-y-4">

            {/* Company breakdown — blocked */}
            {sortedBlockedCo.length > 0 && (
              <div className="bg-red-950/20 border border-red-800/40 rounded-xl p-4">
                <h3 className="text-sm font-medium text-red-300 mb-3">🏢 חסימות לפי חברה ({blocked.length} סה״כ)</h3>
                <div className="space-y-2">
                  {sortedBlockedCo.map(([company, count]) => {
                    const color = companyColor(company)
                    const pct = Math.round((count / maxBlocked) * 100)
                    return (
                      <div key={company} className="flex items-center gap-3 text-xs">
                        <span className="w-32 shrink-0 text-gray-300 text-right font-medium">{company}</span>
                        <div className="flex-1 bg-gray-800 rounded-full h-2.5 overflow-hidden">
                          <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: color }} />
                        </div>
                        <span className="w-8 text-right font-mono font-bold" style={{ color }}>{count}</span>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Summary by UA */}
            {Object.keys(byUA).length > 0 && (
              <div className="bg-gray-900/60 border border-gray-700/40 rounded-xl p-4">
                <h3 className="text-sm font-medium text-gray-300 mb-3">סיכום לפי User Agent</h3>
                <div className="space-y-1">
                  {Object.entries(byUA).sort((a, b) => b[1] - a[1]).map(([ua, count]) => (
                    <div key={ua} className="flex items-center justify-between gap-3 text-xs">
                      <span className="font-mono text-gray-400 truncate" dir="ltr">{ua}</span>
                      <span className="shrink-0 bg-red-900/60 text-red-300 px-2 py-0.5 rounded-full font-medium">{count}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Blocked table */}
            <div className="bg-gray-900 rounded-xl border border-red-800/30 overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-gray-400 text-xs border-b border-gray-800">
                    <th className="text-right px-4 py-2">שעה</th>
                    <th className="text-right px-4 py-2">אתר</th>
                    <th className="text-right px-4 py-2">נתיב</th>
                    <th className="text-right px-4 py-2">שכבה</th>
                    <th className="text-right px-4 py-2">חברה</th>
                    <th className="text-right px-4 py-2">User Agent</th>
                  </tr>
                </thead>
                <tbody>
                  {blocked.length === 0 && (
                    <tr><td colSpan={6} className="text-center py-10 text-gray-500 text-xs">אין חסימות</td></tr>
                  )}
                  {blocked.map((v, i) => {
                    const layer   = resolveLayer(v)
                    const company = botToCompany(v.botName)
                    const color   = companyColor(company)
                    const layerColor =
                      layer === 1 ? '#60a5fa' : layer === 3 ? '#c084fc' : '#f87171'
                    return (
                      <tr key={v.id ?? i} className="border-b border-gray-800/40 hover:bg-red-950/10 bg-red-950/5">
                        <td className="px-4 py-2 text-gray-400 text-xs" dir="ltr">
                          {new Date(v.timestamp).toLocaleTimeString('he-IL', { timeZone: 'Asia/Jerusalem' })}
                        </td>
                        <td className="px-4 py-2 text-gray-400 text-xs" dir="ltr">
                          {(() => { try { return new URL(v.site).hostname } catch { return v.site } })()}
                        </td>
                        <td className="px-4 py-2 font-mono text-xs text-red-300" dir="ltr">{v.path}</td>
                        <td className="px-4 py-2 text-xs font-mono font-bold" style={{ color: layerColor }}>
                          L{layer ?? 2}
                        </td>
                        <td className="px-4 py-2 text-xs font-medium" style={{ color }}>{company}</td>
                        <td className="px-4 py-2 font-mono text-xs text-gray-500 max-w-xs truncate" dir="ltr" title={v.userAgent}>
                          {v.userAgent ?? '—'}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      })()}

      {/* Clients tab */}
      {tab === 'clients' && <ClientsPanel />}

      {/* Requests tab */}
      {tab === 'requests' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-400">{requests.length} קריאות סה״כ</p>
            <button onClick={fetchRequests} className="text-xs bg-gray-800 hover:bg-gray-700 text-white px-3 py-1.5 rounded-lg">↻ רענן</button>
          </div>

          {requests.length === 0 && (
            <div className="bg-gray-900 rounded-xl border border-gray-800 p-10 text-center text-gray-500 text-sm">אין קריאות עדיין</div>
          )}

          {requests.map(req => {
            const isOpen = expandedReq === req.id
            const typeInfo = {
              bug:     { label: 'באג',    icon: '🐛', cls: 'bg-red-900/40 border-red-700/50 text-red-300' },
              feature: { label: 'פיצ׳ר',  icon: '✨', cls: 'bg-blue-900/40 border-blue-700/50 text-blue-300' },
              content: { label: 'תוכן',   icon: '📝', cls: 'bg-green-900/40 border-green-700/50 text-green-300' },
              other:   { label: 'כללי',   icon: '💬', cls: 'bg-gray-800/60 border-gray-600/50 text-gray-300' },
            }[req.type] ?? { label: req.type, icon: '❓', cls: 'bg-gray-800 border-gray-600 text-gray-300' }

            const statusInfo = {
              new:         { label: 'חדש',      cls: 'bg-blue-900/50 text-blue-300' },
              in_progress: { label: 'בטיפול',   cls: 'bg-yellow-900/50 text-yellow-300' },
              waiting:     { label: 'ממתין',    cls: 'bg-orange-900/50 text-orange-300' },
              done:        { label: 'הושלם',    cls: 'bg-green-900/50 text-green-300' },
              rejected:    { label: 'נדחה',     cls: 'bg-gray-800 text-gray-400' },
            }[req.status] ?? { label: req.status, cls: 'bg-gray-800 text-gray-400' }

            const priorityInfo = {
              low:    { label: 'נמוך',  cls: 'text-gray-500' },
              normal: { label: 'רגיל',  cls: 'text-blue-400' },
              urgent: { label: 'דחוף',  cls: 'text-red-400 font-bold' },
            }[req.priority] ?? { label: req.priority, cls: 'text-gray-400' }

            return (
              <div key={req.id} className={`bg-gray-900 rounded-xl border transition-colors ${isOpen ? 'border-orange-800/60' : 'border-gray-800 hover:border-gray-700'}`}>
                {/* Row header — always visible */}
                <button
                  onClick={() => setExpandedReq(isOpen ? null : req.id)}
                  className="w-full text-right px-4 py-3 flex items-center gap-3"
                >
                  <span className={`shrink-0 inline-flex items-center gap-1 border rounded-full px-2 py-0.5 text-xs font-medium ${typeInfo.cls}`}>
                    {typeInfo.icon} {typeInfo.label}
                  </span>
                  <span className="flex-1 text-sm font-medium text-white truncate">{req.title}</span>
                  <span className="text-xs text-gray-500 shrink-0" dir="ltr">{req.host}</span>
                  <span className={`shrink-0 text-xs px-2 py-0.5 rounded-full ${statusInfo.cls}`}>{statusInfo.label}</span>
                  <span className={`shrink-0 text-xs ${priorityInfo.cls}`}>{priorityInfo.label}</span>
                  <span className="shrink-0 text-gray-500 text-xs" dir="ltr">{new Date(req.createdAt).toLocaleDateString('he-IL')}</span>
                  <span className={`shrink-0 text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`}>▾</span>
                </button>

                {/* Expanded content */}
                {isOpen && (
                  <div className="border-t border-gray-800 px-4 py-4 space-y-4">
                    {/* Description */}
                    <div>
                      <p className="text-xs text-gray-500 mb-1">תיאור</p>
                      <p className="text-sm text-gray-200 whitespace-pre-wrap leading-relaxed">{req.description}</p>
                    </div>

                    {/* Page URL if present */}
                    {req.pageUrl && (
                      <div>
                        <p className="text-xs text-gray-500 mb-1">עמוד קשור</p>
                        <a href={req.pageUrl} target="_blank" rel="noopener noreferrer"
                          className="text-xs text-blue-400 hover:underline font-mono" dir="ltr">{req.pageUrl}</a>
                      </div>
                    )}

                    {/* Admin estimate */}
                    <div className="flex items-center gap-3">
                      <label className="text-xs text-gray-500 shrink-0">הערכת זמן:</label>
                      <input
                        defaultValue={req.adminEstimate ?? ''}
                        onBlur={async e => {
                          const val = e.target.value.trim()
                          if (val === (req.adminEstimate ?? '')) return
                          await fetch('/api/admin/requests', {
                            method: 'PATCH',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ host: req.host, id: req.id, adminEstimate: val }),
                          })
                          fetchRequests()
                        }}
                        placeholder="לדוגמה: 2 ימים"
                        className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-orange-500"
                      />

                      {/* Status change */}
                      <select
                        value={req.status}
                        onChange={async e => {
                          await fetch('/api/admin/requests', {
                            method: 'PATCH',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ host: req.host, id: req.id, status: e.target.value }),
                          })
                          fetchRequests()
                        }}
                        className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-orange-500"
                      >
                        <option value="new">חדש</option>
                        <option value="in_progress">בטיפול</option>
                        <option value="waiting">ממתין</option>
                        <option value="done">הושלם</option>
                        <option value="rejected">נדחה</option>
                      </select>
                    </div>

                    {/* Comments */}
                    {req.comments && req.comments.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-xs text-gray-500">תגובות ({req.comments.length})</p>
                        {req.comments.map(c => (
                          <div key={c.id} className={`rounded-lg px-3 py-2 text-xs ${c.author === 'admin' ? 'bg-orange-950/40 border border-orange-800/30 text-orange-200' : 'bg-gray-800 text-gray-300'}`}>
                            <span className="font-medium">{c.author === 'admin' ? '👤 מנהל' : '🧑 לקוח'}</span>
                            <span className="text-gray-500 mr-2" dir="ltr">{new Date(c.createdAt).toLocaleString('he-IL')}</span>
                            <p className="mt-1 whitespace-pre-wrap">{c.text}</p>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Reply box */}
                    <div className="flex gap-2">
                      <textarea
                        value={replyText[req.id] ?? ''}
                        onChange={e => setReplyText(prev => ({ ...prev, [req.id]: e.target.value }))}
                        placeholder="כתוב תגובה ללקוח..."
                        rows={2}
                        className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-orange-500 resize-none"
                      />
                      <button
                        disabled={!replyText[req.id]?.trim() || sendingReply === req.id}
                        onClick={async () => {
                          const text = replyText[req.id]?.trim()
                          if (!text) return
                          setSendingReply(req.id)
                          await fetch(`/api/admin/requests/${req.id}/comments`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ host: req.host, text }),
                          })
                          setReplyText(prev => ({ ...prev, [req.id]: '' }))
                          setSendingReply(null)
                          fetchRequests()
                        }}
                        className="shrink-0 bg-orange-700 hover:bg-orange-600 disabled:opacity-40 text-white px-4 py-2 rounded-lg text-xs font-medium"
                      >
                        {sendingReply === req.id ? '...' : 'שלח'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Setup tab */}
      {tab === 'setup' && (
        <div className="space-y-4">

          <SetupCard step="1" title="Next.js — הוסף middleware.ts לשורש הפרויקט">
            <CopyBlock text={snippetMiddleware} />
          </SetupCard>

          <SetupCard step="2" title="Vite / React — הוסף לindex.html לפני </body>">
            <CopyBlock text={snippetScript} />
          </SetupCard>

          <SetupCard step="🔑" title="מפתח API">
            <p className="text-xs text-gray-400 mb-2">מפתח זה מוטמע אוטומטית בקוד למעלה</p>
            <Code>{apiKey || '...'}</Code>
          </SetupCard>

          <SetupCard step="🌐" title="כתובת המוניטור">
            <Code>{monitorUrl}</Code>
          </SetupCard>

        </div>
      )}
    </main>
  )
}

function Stat({ label, value, color }: { label: string; value: number; color: 'blue' | 'green' | 'yellow' | 'red' | 'purple' | 'gray' }) {
  const cls = {
    blue:   'border-blue-800   bg-blue-950/40   text-blue-400',
    green:  'border-green-800  bg-green-950/40  text-green-400',
    yellow: 'border-yellow-800 bg-yellow-950/40 text-yellow-400',
    red:    'border-red-800    bg-red-950/40    text-red-400',
    purple: 'border-purple-800 bg-purple-950/40 text-purple-400',
    gray:   'border-gray-700   bg-gray-800/60   text-gray-300',
  }[color]
  return (
    <div className={`rounded-xl border p-4 ${cls}`}>
      <div className="text-3xl font-bold">{value}</div>
      <div className="text-xs text-gray-400 mt-1">{label}</div>
    </div>
  )
}

function SetupCard({ step, title, children }: { step: string; title: string; children: React.ReactNode }) {
  return (
    <div className="bg-gray-900 rounded-xl border border-gray-800 p-5">
      <div className="flex items-center gap-3 mb-3">
        <span className="bg-blue-700 text-white text-xs font-bold w-7 h-7 rounded-full flex items-center justify-center shrink-0">{step}</span>
        <h3 className="font-medium text-sm">{title}</h3>
      </div>
      {children}
    </div>
  )
}

function Code({ children }: { children: React.ReactNode }) {
  return (
    <pre className="bg-gray-800 rounded-lg px-4 py-3 text-xs text-green-300 font-mono overflow-x-auto" dir="ltr">
      {children}
    </pre>
  )
}

function CopyBlock({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  function copy() {
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <div className="relative">
      <pre className="bg-gray-800 rounded-lg px-4 py-3 text-xs text-green-300 font-mono overflow-x-auto" dir="ltr">
        {text}
      </pre>
      <button onClick={copy}
        className="absolute top-2 left-2 bg-gray-700 hover:bg-gray-600 text-white text-xs px-2 py-1 rounded">
        {copied ? '✓' : 'העתק'}
      </button>
    </div>
  )
}
