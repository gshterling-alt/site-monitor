'use client'

import { useEffect, useState, useCallback } from 'react'
import type { Visit, DayStats } from '@/lib/types'

const TODAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(new Date())

export default function Dashboard() {
  const [siteUrl, setSiteUrl] = useState('')
  const [inputUrl, setInputUrl] = useState('')
  const [visits, setVisits] = useState<Visit[]>([])
  const [stats, setStats] = useState<DayStats | null>(null)
  const [saving, setSaving] = useState(false)
  const [lastUpdated, setLastUpdated] = useState<string>('')

  const fetchData = useCallback(async () => {
    const [vRes, sRes] = await Promise.all([
      fetch('/api/visits'),
      fetch(`/api/stats?date=${TODAY}`),
    ])
    const { visits: v } = await vRes.json()
    const s = await sRes.json()
    setVisits(v)
    setStats(s)
    setLastUpdated(new Date().toLocaleTimeString('he-IL'))
  }, [])

  useEffect(() => {
    fetch('/api/set-site').then(r => r.json()).then(d => {
      setSiteUrl(d.siteUrl ?? '')
      setInputUrl(d.siteUrl ?? '')
    })
    fetchData()
    const id = setInterval(fetchData, 15000)
    return () => clearInterval(id)
  }, [fetchData])

  async function saveSite() {
    setSaving(true)
    await fetch('/api/set-site', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ siteUrl: inputUrl }),
    })
    setSiteUrl(inputUrl)
    setSaving(false)
  }

  const snippet = `// middleware.ts — הוסף לאתר המנוטר
import { NextRequest, NextResponse } from 'next/server'

export function middleware(req: NextRequest) {
  const url = process.env.MONITOR_URL ?? '${typeof window !== 'undefined' ? window.location.origin : 'https://site-monitor.vercel.app'}'
  fetch(\`\${url}/api/log-visit\`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': process.env.MONITOR_API_KEY ?? '',
    },
    body: JSON.stringify({
      path: req.nextUrl.pathname,
      userAgent: req.headers.get('user-agent') ?? '',
      site: '${siteUrl}',
    }),
  }).catch(() => {})
  return NextResponse.next()
}`

  return (
    <main className="max-w-4xl mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-blue-400">🔍 Site Monitor</h1>
        {lastUpdated && (
          <span className="text-xs text-gray-500">עדכון אחרון: {lastUpdated}</span>
        )}
      </div>

      {/* Site URL Input */}
      <div className="bg-gray-900 rounded-xl p-5 border border-gray-800">
        <label className="block text-sm text-gray-400 mb-2">אתר לניטור</label>
        <div className="flex gap-3">
          <input
            type="url"
            value={inputUrl}
            onChange={e => setInputUrl(e.target.value)}
            placeholder="https://your-site.vercel.app"
            className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-4 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 text-left"
            dir="ltr"
          />
          <button
            onClick={saveSite}
            disabled={saving || !inputUrl}
            className="bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white px-5 py-2 rounded-lg text-sm font-medium transition-colors"
          >
            {saving ? 'שומר...' : 'שמור'}
          </button>
        </div>
        {siteUrl && (
          <p className="text-xs text-green-400 mt-2">✓ מנטר: {siteUrl}</p>
        )}
      </div>

      {/* Stats Cards */}
      {stats && (
        <div className="grid grid-cols-3 gap-4">
          <StatCard label="סה״כ היום" value={stats.total} color="blue" />
          <StatCard label="👤 אנשים" value={stats.humans} color="green" />
          <StatCard label="🤖 בוטים AI" value={stats.bots} color="yellow" />
        </div>
      )}

      {/* Controls */}
      <div className="flex gap-3">
        <button
          onClick={fetchData}
          className="bg-gray-800 hover:bg-gray-700 text-white px-4 py-2 rounded-lg text-sm transition-colors"
        >
          ↻ רענן
        </button>
        <a
          href={`/api/report?date=${TODAY}`}
          className="bg-green-700 hover:bg-green-600 text-white px-4 py-2 rounded-lg text-sm transition-colors"
        >
          ⬇ הורד Excel היום
        </a>
      </div>

      {/* Recent Visits */}
      <div className="bg-gray-900 rounded-xl border border-gray-800 overflow-hidden">
        <div className="px-5 py-3 border-b border-gray-800 flex items-center justify-between">
          <span className="font-medium text-sm">כניסות אחרונות</span>
          <span className="text-xs text-gray-500">{visits.length} רשומות</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-gray-400 text-xs border-b border-gray-800">
                <th className="text-right px-4 py-2 font-medium">שעה</th>
                <th className="text-right px-4 py-2 font-medium">נתיב</th>
                <th className="text-right px-4 py-2 font-medium">סוג</th>
                <th className="text-right px-4 py-2 font-medium">פרטים</th>
              </tr>
            </thead>
            <tbody>
              {visits.length === 0 && (
                <tr>
                  <td colSpan={4} className="text-center py-8 text-gray-500 text-xs">
                    אין כניסות עדיין. הוסף את ה-snippet לאתר כדי להתחיל לנטר.
                  </td>
                </tr>
              )}
              {visits.map((v, i) => (
                <tr key={v.id ?? i} className="border-b border-gray-800/50 hover:bg-gray-800/30 transition-colors">
                  <td className="px-4 py-2 text-gray-400 text-xs whitespace-nowrap" dir="ltr">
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
      </div>

      {/* Snippet */}
      <div className="bg-gray-900 rounded-xl border border-gray-800 overflow-hidden">
        <div className="px-5 py-3 border-b border-gray-800">
          <span className="font-medium text-sm">📋 Snippet להטמעה באתר המנוטר</span>
        </div>
        <pre className="p-4 text-xs text-green-300 overflow-x-auto leading-relaxed" dir="ltr">
          {snippet}
        </pre>
      </div>
    </main>
  )
}

function StatCard({ label, value, color }: { label: string; value: number; color: 'blue' | 'green' | 'yellow' }) {
  const colors = {
    blue: 'border-blue-800 bg-blue-950/40',
    green: 'border-green-800 bg-green-950/40',
    yellow: 'border-yellow-800 bg-yellow-950/40',
  }
  const textColors = {
    blue: 'text-blue-400',
    green: 'text-green-400',
    yellow: 'text-yellow-400',
  }
  return (
    <div className={`rounded-xl border p-4 ${colors[color]}`}>
      <div className={`text-3xl font-bold ${textColors[color]}`}>{value}</div>
      <div className="text-xs text-gray-400 mt-1">{label}</div>
    </div>
  )
}
