'use client'

import { useEffect, useState, useCallback } from 'react'
import type { Visit, DayStats } from '@/lib/types'
import ClientsPanel from '@/components/ClientsPanel'

const todayKey = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(new Date())

export default function Dashboard() {
  const [filterUrl,  setFilterUrl]  = useState('')
  const [apiKey,     setApiKey]     = useState('')
  const [allVisits,  setAllVisits]  = useState<Visit[]>([])
  const [stats,      setStats]      = useState<DayStats | null>(null)
  const [lastUpdate, setLastUpdate] = useState('')
  const [tab,        setTab]        = useState<'live' | 'setup' | 'clients'>('live')
  const [dateFilter, setDateFilter] = useState<string>('')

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
export function middleware(req: NextRequest) {
  fetch(\`\${MONITOR}/api/log-visit\`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': API_KEY },
    body: JSON.stringify({ path: req.nextUrl.pathname, userAgent: req.headers.get('user-agent') ?? '', site: req.nextUrl.origin }),
  }).catch(() => {})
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

      {/* Stats */}
      <div className="grid grid-cols-5 gap-3">
        <Stat label="סה״כ" value={visits.length} color="blue" />
        <Stat label="👤 אנשים" value={visits.filter(v => v.visitType === 'human').length} color="green" />
        <Stat label="🤖 בוטים" value={visits.filter(v => v.visitType === 'ai_bot').length} color="yellow" />
        <Stat label="⛔ חסומים" value={visits.filter(v => v.path.startsWith('[חסום]')).length} color="red" />
        <Stat label="↪ מנותבים" value={visits.filter(v => v.path.startsWith('[מנותב]')).length} color="purple" />
      </div>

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
        {(['live', 'clients', 'setup'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm rounded-t-lg transition-colors ${
              tab === t ? 'bg-gray-800 text-white' : 'text-gray-500 hover:text-gray-300'
            }`}>
            {t === 'live' ? '📡 כניסות חיות' : t === 'clients' ? '👥 לקוחות' : '⚙️ חיבור אתר חדש'}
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
                <th className="text-right px-4 py-2">סוג</th>
                <th className="text-right px-4 py-2">סטטוס</th>
                <th className="text-right px-4 py-2">פרטים</th>
              </tr>
            </thead>
            <tbody>
              {visits.length === 0 && (
                <tr><td colSpan={6} className="text-center py-10 text-gray-500 text-xs">
                  {filterUrl ? 'אין כניסות לאתר זה' : 'אין כניסות עדיין'}
                </td></tr>
              )}
              {visits.map((v, i) => {
                const blocked = v.path.startsWith('[חסום]')
                const redirected = v.path.startsWith('[מנותב]')
                const displayPath = blocked ? v.path.replace('[חסום] ', '') : redirected ? v.path.replace('[מנותב] ', '') : v.path
                return (
                  <tr key={v.id ?? i} className={`border-b border-gray-800/40 hover:bg-gray-800/30 ${blocked ? 'bg-red-950/20' : redirected ? 'bg-purple-950/20' : ''}`}>
                    <td className="px-4 py-2 text-gray-400 text-xs" dir="ltr">
                      {new Date(v.timestamp).toLocaleTimeString('he-IL', { timeZone: 'Asia/Jerusalem' })}
                    </td>
                    <td className="px-4 py-2 text-gray-400 text-xs" dir="ltr">
                      {(() => { try { return new URL(v.site).hostname } catch { return v.site } })()}
                    </td>
                    <td className="px-4 py-2 font-mono text-xs text-blue-300" dir="ltr">{displayPath}</td>
                    <td className="px-4 py-2">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        v.visitType === 'ai_bot'
                          ? 'bg-yellow-900/60 text-yellow-300'
                          : 'bg-green-900/60 text-green-300'
                      }`}>
                        {v.visitType === 'ai_bot' ? '🤖 בוט' : '👤 אדם'}
                      </span>
                    </td>
                    <td className="px-4 py-2">
                      {blocked
                        ? <span className="inline-flex items-center gap-1 rounded-full bg-red-900/50 border border-red-700/50 px-2 py-0.5 text-xs font-medium text-red-300">🚫 חסום</span>
                        : redirected
                        ? <span className="inline-flex items-center gap-1 rounded-full bg-purple-900/50 border border-purple-700/50 px-2 py-0.5 text-xs font-medium text-purple-300">↪ מנותב</span>
                        : <span className="inline-flex items-center gap-1 rounded-full bg-green-900/30 border border-green-800/40 px-2 py-0.5 text-xs font-medium text-green-400">✅ נכנס</span>
                      }
                    </td>
                    <td className="px-4 py-2 text-gray-500 text-xs">{v.botName ?? ''}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Clients tab */}
      {tab === 'clients' && <ClientsPanel />}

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

function Stat({ label, value, color }: { label: string; value: number; color: 'blue' | 'green' | 'yellow' | 'red' | 'purple' }) {
  const cls = {
    blue:   'border-blue-800   bg-blue-950/40   text-blue-400',
    green:  'border-green-800  bg-green-950/40  text-green-400',
    yellow: 'border-yellow-800 bg-yellow-950/40 text-yellow-400',
    red:    'border-red-800    bg-red-950/40    text-red-400',
    purple: 'border-purple-800 bg-purple-950/40 text-purple-400',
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
