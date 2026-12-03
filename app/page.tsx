'use client'

import { useEffect, useState, useCallback } from 'react'
import type { Visit, DayStats } from '@/lib/types'

const todayKey = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(new Date())

export default function Dashboard() {
  const [siteUrl,    setSiteUrl]    = useState('')
  const [inputUrl,   setInputUrl]   = useState('')
  const [apiKey,     setApiKey]     = useState('')
  const [ngrokUrl,   setNgrokUrl]   = useState('')
  const [visits,     setVisits]     = useState<Visit[]>([])
  const [stats,      setStats]      = useState<DayStats | null>(null)
  const [saving,     setSaving]     = useState(false)
  const [lastUpdate, setLastUpdate] = useState('')
  const [tab,        setTab]        = useState<'live' | 'setup'>('live')

  const fetchData = useCallback(async () => {
    const [vr, sr] = await Promise.all([
      fetch('/api/visits?limit=100'),
      fetch(`/api/stats?date=${todayKey()}`),
    ])
    if (vr.ok) setVisits((await vr.json()).visits)
    if (sr.ok) setStats(await sr.json())
    setLastUpdate(new Date().toLocaleTimeString('he-IL'))
  }, [])

  useEffect(() => {
    fetch('/api/set-site').then(r => r.json()).then(d => {
      setSiteUrl(d.siteUrl ?? '')
      setInputUrl(d.siteUrl ?? '')
      setApiKey(d.apiKey ?? '')
    })
    fetchData()
    const id = setInterval(fetchData, 10_000)
    return () => clearInterval(id)
  }, [fetchData])

  async function saveSite() {
    if (!inputUrl) return
    setSaving(true)
    const r = await fetch('/api/set-site', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ siteUrl: inputUrl }),
    })
    const d = await r.json()
    setSiteUrl(d.siteUrl)
    setApiKey(d.apiKey)
    setSaving(false)
  }

  const monitorBase = ngrokUrl || 'http://localhost:3000'

  const snippet = `// middleware.ts — הוסף לאתר המנוטר
import { NextRequest, NextResponse } from 'next/server'

export function middleware(req: NextRequest) {
  fetch('${monitorBase}/api/log-visit', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': '${apiKey}',
    },
    body: JSON.stringify({
      path: req.nextUrl.pathname,
      userAgent: req.headers.get('user-agent') ?? '',
      site: '${siteUrl}',
    }),
  }).catch(() => {})
  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next|favicon.ico|api).*)'],
}`

  return (
    <main className="max-w-4xl mx-auto p-5 space-y-5" dir="rtl">

      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-blue-400">🔍 Site Monitor</h1>
        {lastUpdate && <span className="text-xs text-gray-500">עדכון: {lastUpdate}</span>}
      </div>

      {/* Site URL input */}
      <div className="bg-gray-900 rounded-xl p-4 border border-gray-800 space-y-3">
        <label className="text-sm text-gray-400">אתר לניטור</label>
        <div className="flex gap-2">
          <input
            type="url" value={inputUrl} dir="ltr"
            onChange={e => setInputUrl(e.target.value)}
            placeholder="https://your-site.vercel.app"
            className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500"
          />
          <button onClick={saveSite} disabled={saving || !inputUrl}
            className="bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white px-4 py-2 rounded-lg text-sm font-medium">
            {saving ? '...' : 'שמור'}
          </button>
        </div>
        {siteUrl && <p className="text-xs text-green-400">✓ מנטר: {siteUrl}</p>}
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-3 gap-3">
          <Stat label="סה״כ היום" value={stats.total} color="blue" />
          <Stat label="👤 אנשים"  value={stats.humans} color="green" />
          <Stat label="🤖 בוטים"  value={stats.bots}   color="yellow" />
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 border-b border-gray-800 pb-0">
        {(['live', 'setup'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm rounded-t-lg transition-colors ${
              tab === t ? 'bg-gray-800 text-white' : 'text-gray-500 hover:text-gray-300'
            }`}>
            {t === 'live' ? '📡 כניסות חיות' : '⚙️ הגדרה'}
          </button>
        ))}
        <div className="flex-1" />
        <a href={`/api/report?date=${todayKey()}`}
          className="mb-1 bg-green-700 hover:bg-green-600 text-white px-3 py-1.5 rounded-lg text-xs font-medium">
          ⬇ Excel היום
        </a>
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
                <th className="text-right px-4 py-2">נתיב</th>
                <th className="text-right px-4 py-2">סוג</th>
                <th className="text-right px-4 py-2">פרטים</th>
              </tr>
            </thead>
            <tbody>
              {visits.length === 0 && (
                <tr><td colSpan={4} className="text-center py-10 text-gray-500 text-xs">
                  אין כניסות עדיין — עבור לטאב ⚙️ הגדרה כדי לחבר את האתר
                </td></tr>
              )}
              {visits.map((v, i) => (
                <tr key={v.id ?? i} className="border-b border-gray-800/40 hover:bg-gray-800/30">
                  <td className="px-4 py-2 text-gray-400 text-xs" dir="ltr">
                    {new Date(v.timestamp).toLocaleTimeString('he-IL', { timeZone: 'Asia/Jerusalem' })}
                  </td>
                  <td className="px-4 py-2 font-mono text-xs text-blue-300" dir="ltr">{v.path}</td>
                  <td className="px-4 py-2">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                      v.visitType === 'ai_bot'
                        ? 'bg-yellow-900/60 text-yellow-300'
                        : 'bg-green-900/60 text-green-300'
                    }`}>
                      {v.visitType === 'ai_bot' ? '🤖 בוט' : '👤 אדם'}
                    </span>
                  </td>
                  <td className="px-4 py-2 text-gray-500 text-xs">{v.botName ?? ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Setup tab */}
      {tab === 'setup' && (
        <div className="space-y-4">

          {/* Step 1 */}
          <SetupCard step="1" title="הרץ ngrok (חושף localhost לאינטרנט)">
            <p className="text-xs text-gray-400 mb-2">
              מאפשר לאתר שב-Vercel לשלוח נתונים למוניטור המקומי שלך.
            </p>
            <Code>ngrok http 3000</Code>
            <label className="block text-xs text-gray-400 mt-3 mb-1">הדבק כאן את ה-URL שngrok נותן (Forwarding):</label>
            <input type="url" value={ngrokUrl} dir="ltr"
              onChange={e => setNgrokUrl(e.target.value)}
              placeholder="https://xxxx-xx-xx.ngrok-free.app"
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500"
            />
          </SetupCard>

          {/* Step 2 */}
          <SetupCard step="2" title="הוסף middleware.ts לאתר המנוטר">
            <p className="text-xs text-gray-400 mb-2">
              צור קובץ <code className="text-blue-300">middleware.ts</code> בשורש פרויקט האתר המנוטר:
            </p>
            <CopyBlock text={snippet} />
          </SetupCard>

          {/* Step 3 */}
          <SetupCard step="3" title='דפלוי + צפה בכניסות חיות'>
            <p className="text-xs text-gray-400">
              אחרי ש-deploy עלה — עבור לטאב <span className="text-blue-300">📡 כניסות חיות</span>.
              כל כניסה לאתר תופיע תוך שניות.
            </p>
            <p className="text-xs text-gray-500 mt-2">
              * המוניטור מתרענן כל 10 שניות אוטומטית.
            </p>
          </SetupCard>

          {/* API Key */}
          <SetupCard step="🔑" title="מפתח API שלך">
            <p className="text-xs text-gray-400 mb-2">נוצר אוטומטית — נמצא גם ב-data/config.json</p>
            <Code>{apiKey || '...'}</Code>
          </SetupCard>

        </div>
      )}
    </main>
  )
}

function Stat({ label, value, color }: { label: string; value: number; color: 'blue'|'green'|'yellow' }) {
  const cls = {
    blue:   'border-blue-800   bg-blue-950/40   text-blue-400',
    green:  'border-green-800  bg-green-950/40  text-green-400',
    yellow: 'border-yellow-800 bg-yellow-950/40 text-yellow-400',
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
