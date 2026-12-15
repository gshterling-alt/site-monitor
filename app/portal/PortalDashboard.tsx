'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { ClientSummary, BotCategory, DevRequest, RequestPriority, RequestStatus, RequestType } from '@/lib/types'
import LineChart, { Legend } from '@/components/LineChart'
import BarChart from '@/components/BarChart'
import Heatmap from '@/components/Heatmap'
import { categoryLabel, CATEGORY_COLORS } from '@/lib/classifier'

const HUMAN   = '#338ced'
const BOT     = '#e76624'
const BLOCKED = '#dc2626'

type Tab = 'overview' | 'bots' | 'analytics' | 'monthly' | 'visits' | 'requests' | 'settings'

const TABS: { id: Tab; label: string }[] = [
  { id: 'overview',  label: '📊 סקירה' },
  { id: 'bots',      label: '🤖 בוטים' },
  { id: 'analytics', label: '📈 ניתוחים' },
  { id: 'monthly',   label: '📅 חודשים' },
  { id: 'visits',    label: '📋 כניסות' },
  { id: 'requests',  label: '📝 בקשות' },
  { id: 'settings',  label: '⚙️ הגדרות' },
]

export default function PortalDashboard() {
  const router = useRouter()
  const [data, setData] = useState<ClientSummary | null>(null)
  const [error, setError] = useState('')
  const [days, setDays] = useState(30)
  const [tab, setTab] = useState<Tab>('overview')
  const [updated, setUpdated] = useState('')

  const load = useCallback(async () => {
    const r = await fetch(`/api/portal/summary?days=${days}`, { cache: 'no-store' })
    if (r.status === 401) { router.push('/login'); return }
    if (!r.ok) { setError('שגיאה בטעינת הנתונים'); return }
    setData(await r.json())
    setUpdated(new Date().toLocaleTimeString('he-IL'))
  }, [days, router])

  useEffect(() => {
    load()
    const id = setInterval(load, 60_000)
    return () => clearInterval(id)
  }, [load])

  // Hash-based tab navigation
  useEffect(() => {
    const hash = window.location.hash.replace('#', '') as Tab
    if (TABS.some(t => t.id === hash)) setTab(hash)
  }, [])

  function switchTab(t: Tab) {
    setTab(t)
    history.replaceState(null, '', `#${t}`)
  }

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' })
    router.push('/entry')
  }

  if (error) return (
    <Shell><div className="rounded-xl border border-red-900 bg-red-950/40 p-6 text-center text-red-300">{error}</div></Shell>
  )
  if (!data) return <Shell><div className="py-24 text-center text-gray-500">טוען נתונים…</div></Shell>

  const host = (() => { try { return new URL(data.client.site.includes('://') ? data.client.site : `https://${data.client.site}`).hostname } catch { return data.client.site } })()

  return (
    <Shell>
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs text-gray-500">Site Monitor · פורטל לקוח</p>
          <h1 className="text-2xl font-bold">{data.client.name}</h1>
          <p className="text-sm text-gray-400" dir="ltr">{host}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented value={days} onChange={setDays} options={[[1, 'היום'], [7, '7 ימים'], [30, '30 ימים'], [90, '90 ימים']]} />
          {updated && <span className="text-xs text-gray-500">עודכן {updated}</span>}
          <button onClick={logout} className="text-xs text-gray-400 hover:text-white bg-gray-800 px-3 py-1.5 rounded-lg">יציאה</button>
        </div>
      </header>

      {/* Default password warning */}
      {data.client.usingDefaultPassword && (
        <div className="rounded-xl border border-yellow-800 bg-yellow-950/30 px-4 py-3 text-sm text-yellow-300">
          ⚠️ הסיסמה שלך היא סיסמת ברירת המחדל — מומלץ להחליף ב<button className="underline" onClick={() => switchTab('settings')}>הגדרות</button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 overflow-x-auto border-b border-gray-800 pb-0 scrollbar-none">
        {TABS.map(t => (
          <button key={t.id} onClick={() => switchTab(t.id)}
            className={`shrink-0 px-4 py-2 text-sm rounded-t-lg transition-colors whitespace-nowrap ${
              tab === t.id ? 'bg-gray-800 text-white' : 'text-gray-500 hover:text-gray-300'
            }`}>{t.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {tab === 'overview'  && <OverviewTab data={data} />}
      {tab === 'bots'      && <BotsTab data={data} />}
      {tab === 'analytics' && <AnalyticsTab data={data} />}
      {tab === 'monthly'   && <MonthlyTab data={data} />}
      {tab === 'visits'    && <VisitsTab />}
      {tab === 'requests'  && <RequestsTab />}
      {tab === 'settings'  && <SettingsTab site={host} />}

      <footer className="pb-6 text-center text-xs text-gray-600">Site Monitor · הנתונים מתעדכנים כל דקה</footer>
    </Shell>
  )
}

// ── Overview Tab ──────────────────────────────────────────────────────────────

function OverviewTab({ data }: { data: ClientSummary }) {
  const [showTable, setShowTable] = useState(false)
  const p = data.client.pricePerVisit
  const cur = data.client.currency
  const t = data.totals

  return (
    <>
      <section className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <Kpi label="🤖 כניסות לא-אנושיות" value={fmt(t.bots)} delta={delta(t.bots, data.previous.bots)} accent />
        <Kpi label="⏱ זמן כלים באתר" value={fmtDuration(t.botSeconds)}
          sub={t.botSessions ? `${fmt(t.botSessions)} ביקורים` : undefined} />
        <Kpi label={`💰 עלות (${fmtMoney(p, cur)}/כניסה)`} value={fmtMoney(t.bots * p, cur)} />
        <Kpi label="👤 אנשים" value={fmt(t.humans)} delta={delta(t.humans, data.previous.humans)} />
        <Kpi label="מבקרים ייחודיים" value={fmt(t.uniqueVisitors)} sub={`${t.returningPct}% חוזרים`} />
        <Kpi label="סה״כ כניסות" value={fmt(t.total)} delta={delta(t.total, data.previous.total)} />
        <Kpi label="🚫 בוטים שנחסמו" value={fmt(t.blocked)}
          sub={t.bots && t.blocked > 0 ? `${Math.round((t.blocked / t.bots) * 100)}% מכלל הבוטים` : 'אין חסימות בתקופה זו'}
          blocked={t.blocked > 0} />
      </section>
      <p className="text-xs text-gray-500">השינוי לעומת {data.range.days} הימים הקודמים.</p>
      <Card title="כניסות ביום — אנשים מול לא-אנושיים"
        action={<button onClick={() => setShowTable(s => !s)} className="text-xs text-blue-400 hover:underline">{showTable ? 'גרף' : 'טבלה'}</button>}>
        {showTable ? (
          <Table head={['תאריך', 'אנשים', 'לא-אנושיים', '⛔ נחסמו']} rows={[...data.daily].reverse().map(d => [fmtDay(d.date), fmt(d.humans), fmt(d.bots), fmt(d.blocked)])} />
        ) : (
          <>
            <Legend items={[{ name: 'אנשים', color: HUMAN }, { name: 'לא-אנושיים', color: BOT }, { name: 'נחסמו', color: BLOCKED }]} />
            <LineChart ariaLabel="כניסות ביום" labels={data.daily.map(d => d.date)} formatLabel={fmtDay}
              series={[
                { name: 'אנשים', color: HUMAN, values: data.daily.map(d => d.humans) },
                { name: 'לא-אנושיים', color: BOT, values: data.daily.map(d => d.bots) },
                { name: 'נחסמו', color: BLOCKED, values: data.daily.map(d => d.blocked) },
              ]} />
          </>
        )}
      </Card>
    </>
  )
}

// ── Bots Tab ──────────────────────────────────────────────────────────────────

function BotsTab({ data }: { data: ClientSummary }) {
  const [catFilter, setCatFilter] = useState<BotCategory | 'all'>('all')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const p = data.client.pricePerVisit
  const cur = data.client.currency

  const cats: BotCategory[] = ['ai', 'search', 'social', 'seo', 'other']
  const catCount = (cat: BotCategory) => data.bots.filter(b => b.category === cat).reduce((s, b) => s + b.visits, 0)

  const filtered = data.bots
    .filter(b => catFilter === 'all' || b.category === catFilter)
    .filter(b => !search || b.name.toLowerCase().includes(search.toLowerCase()))

  const selectedBot = selected ? data.bots.find(b => b.name === selected) : null

  const isNewBot = (firstSeen: string | undefined) => {
    if (!firstSeen) return false
    return Date.now() - Date.parse(firstSeen) < 7 * 86_400_000
  }

  return (
    <>
      {/* Category chips */}
      <div className="flex flex-wrap gap-2">
        <Chip active={catFilter === 'all'} onClick={() => setCatFilter('all')} color="#6b7280">
          הכל ({data.bots.reduce((s, b) => s + b.visits, 0)})
        </Chip>
        {cats.map(cat => (
          <Chip key={cat} active={catFilter === cat} onClick={() => setCatFilter(cat)} color={CATEGORY_COLORS[cat]}>
            {categoryLabel(cat)} ({catCount(cat)})
          </Chip>
        ))}
      </div>
      {/* Search */}
      <input value={search} onChange={e => setSearch(e.target.value)} placeholder="חיפוש לפי שם בוט…"
        className="w-full max-w-xs bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500" />

      {filtered.length === 0 ? <Empty>לא נמצאו בוטים</Empty> : (
        <Card title="פירוט כלים ומנועים">
          <Table
            head={['כלי / בוט', 'קטגוריה', 'כניסות', 'ביקורים', 'זמן באתר', 'התחיל לסרוק', 'עלות']}
            rows={filtered.map(b => [
              <button key="n" className="text-right hover:text-blue-400 transition-colors" onClick={() => setSelected(b.name === selected ? null : b.name)}>
                {isNewBot(b.firstSeen) && <span className="text-[10px] bg-blue-700 text-white rounded px-1 mr-1">🆕</span>}
                {b.name}
              </button>,
              <span key="c" className="text-xs px-1.5 py-0.5 rounded" style={{ background: `${b.category ? CATEGORY_COLORS[b.category] : '#6b7280'}22`, color: b.category ? CATEGORY_COLORS[b.category] : '#9ca3af' }}>{b.category ? categoryLabel(b.category) : '—'}</span>,
              fmt(b.visits), fmt(b.sessions), fmtDuration(b.seconds),
              b.firstSeen ? fmtDay(b.firstSeen.slice(0, 10)) : '—',
              fmtMoney(b.visits * p, cur),
            ])}
            foot={['סה״כ', '', '', fmt(data.totals.botSessions), fmtDuration(data.totals.botSeconds), '', fmtMoney(data.totals.bots * p, cur)]}
            bars={filtered.map(b => b.visits / (filtered[0]?.visits || 1))}
          />
        </Card>
      )}

      {/* Bot detail */}
      {selectedBot && (
        <Card title={`פירוט: ${selectedBot.name}`} action={<button onClick={() => setSelected(null)} className="text-xs text-gray-400">סגור ✕</button>}>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <MiniStat label="כניסות" value={fmt(selectedBot.visits)} />
            <MiniStat label="ביקורים" value={fmt(selectedBot.sessions)} />
            <MiniStat label="זמן באתר" value={fmtDuration(selectedBot.seconds)} />
            <MiniStat label="ממוצע לביקור" value={fmtDuration(selectedBot.sessions ? selectedBot.seconds / selectedBot.sessions : 0)} />
          </div>
          {selectedBot.firstSeen && (
            <p className="mt-3 text-xs text-gray-400">
              🕐 זוהה לראשונה: <span className="text-white">{new Date(selectedBot.firstSeen).toLocaleDateString('he-IL', { year: 'numeric', month: 'long', day: 'numeric' })}</span>
              {isNewBot(selectedBot.firstSeen) && <span className="mr-2 text-blue-400">— הופיע לאחרונה!</span>}
            </p>
          )}
        </Card>
      )}
    </>
  )
}

// ── Analytics Tab ─────────────────────────────────────────────────────────────

function AnalyticsTab({ data }: { data: ClientSummary }) {
  const cats = Object.entries(data.categoryTotals ?? {}).sort((a, b) => b[1] - a[1]) as [BotCategory, number][]
  const totalBots = cats.reduce((s, [, v]) => s + v, 0)

  return (
    <>
      <Card title="התפלגות כניסות לפי שעה">
        {data.hourly && data.hourly.length > 0 ? (
          <>
            <Legend items={[{ name: 'אנשים', color: HUMAN }, { name: 'לא-אנושיים', color: BOT }]} />
            <BarChart
              ariaLabel="התפלגות שעתית"
              labels={data.hourly.map(h => `${h.hour}:00`)}
              series={[
                { name: 'אנשים', color: HUMAN, values: data.hourly.map(h => h.humans) },
                { name: 'לא-אנושיים', color: BOT, values: data.hourly.map(h => h.bots) },
              ]}
              stacked
            />
          </>
        ) : <Empty>אין נתוני שעות עדיין</Empty>}
      </Card>

      <div className="grid gap-5 md:grid-cols-2">
        <Card title="מפת חום — אנשים (שעה × יום)">
          {data.heatmap && data.heatmap.length > 0 ? (
            <Heatmap
              ariaLabel="מפת חום אנשים"
              color={HUMAN}
              data={data.heatmap.map(h => ({ weekday: h.weekday, hour: h.hour, value: h.humans }))}
            />
          ) : <Empty>אין נתונים</Empty>}
        </Card>
        <Card title="מפת חום — לא-אנושיים (שעה × יום)">
          {data.heatmap && data.heatmap.some(h => h.bots > 0) ? (
            <Heatmap
              ariaLabel="מפת חום בוטים"
              color={BOT}
              data={data.heatmap.map(h => ({ weekday: h.weekday, hour: h.hour, value: h.bots }))}
            />
          ) : <Empty>אין נתוני בוטים</Empty>}
        </Card>
      </div>

      {cats.length > 0 && (
        <Card title="חלוקה לפי קטגוריות בוטים">
          <div className="space-y-2">
            {cats.map(([cat, count]) => (
              <div key={cat} className="flex items-center gap-3 text-sm">
                <div className="w-24 shrink-0 text-gray-300">{categoryLabel(cat)}</div>
                <div className="flex-1 h-5 bg-gray-800 rounded overflow-hidden">
                  <div className="h-full rounded" style={{ width: `${(count / totalBots) * 100}%`, background: CATEGORY_COLORS[cat] }} />
                </div>
                <div className="w-20 text-left tabular-nums text-gray-300">{fmt(count)} ({Math.round((count / totalBots) * 100)}%)</div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="grid gap-5 md:grid-cols-2">
        <Card title="דפים מובילים — אנשים"><RankList items={data.topPaths} empty="אין נתונים" /></Card>
        <Card title="דפים מובילים — בוטים"><RankList items={data.topBotPaths} empty="אין נתונים" /></Card>
      </div>
    </>
  )
}

// ── Monthly Tab ───────────────────────────────────────────────────────────────

function MonthlyTab({ data }: { data: ClientSummary }) {
  const months = [...data.monthly].reverse()
  const [sel, setSel] = useState(months[0]?.month ?? '')
  const p = data.client.pricePerVisit
  const cur = data.client.currency

  return (
    <>
      <Card title="סיכום חודשי"
        action={months.length > 0 && (
          <div className="flex items-center gap-2">
            <select value={sel} onChange={e => setSel(e.target.value)}
              className="rounded-md border border-gray-700 bg-gray-800 px-2 py-1 text-xs text-white">
              {months.map(m => <option key={m.month} value={m.month}>{fmtMonth(m.month)}</option>)}
            </select>
            <a href={`/api/portal/report?days=90`}
              className="rounded-lg bg-green-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-green-600">⬇ Excel</a>
          </div>
        )}>
        {months.length === 0 ? <Empty>אין נתונים חודשיים</Empty> : (
          <Table head={['חודש', 'אנשים', 'לא-אנושיים', 'זמן כלים', 'עלות']}
            rows={months.map(m => [fmtMonth(m.month), fmt(m.humans), fmt(m.bots), fmtDuration(m.botSeconds), fmtMoney(m.bots * p, cur)])} />
        )}
      </Card>

      {data.monthly.length >= 2 && (
        <Card title="גרף חודשי">
          <Legend items={[{ name: 'אנשים', color: HUMAN }, { name: 'לא-אנושיים', color: BOT }]} />
          <BarChart
            ariaLabel="כניסות חודשיות"
            labels={data.monthly.map(m => m.month)}
            formatLabel={fmtMonth}
            series={[
              { name: 'אנשים', color: HUMAN, values: data.monthly.map(m => m.humans) },
              { name: 'לא-אנושיים', color: BOT, values: data.monthly.map(m => m.bots) },
            ]}
            stacked
          />
        </Card>
      )}
    </>
  )
}

// ── Visits Tab ────────────────────────────────────────────────────────────────

function VisitsTab() {
  const [visits, setVisits] = useState<{ timestamp: string; path: string; visitType: string; botName?: string; botCategory?: string; isReturning: boolean }[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(1)
  const [typeFilter, setTypeFilter] = useState('')
  const [catFilter, setCatFilter] = useState('')
  const [loading, setLoading] = useState(false)

  const load = useCallback(async (p = 1) => {
    setLoading(true)
    const sp = new URLSearchParams({ page: String(p) })
    if (typeFilter) sp.set('type', typeFilter)
    if (catFilter) sp.set('category', catFilter)
    const r = await fetch(`/api/portal/visits?${sp}`)
    if (r.ok) {
      const j = await r.json()
      setVisits(j.visits)
      setTotal(j.total)
      setPage(j.page)
      setPages(j.pages)
    }
    setLoading(false)
  }, [typeFilter, catFilter])

  useEffect(() => { load(1) }, [load])

  const csvUrl = `/api/portal/visits?format=csv${typeFilter ? `&type=${typeFilter}` : ''}${catFilter ? `&category=${catFilter}` : ''}`

  return (
    <Card title={`יומן כניסות (${fmt(total)})`}
      action={<a href={csvUrl} className="text-xs text-green-400 hover:underline">⬇ CSV</a>}>
      <div className="flex flex-wrap gap-2 mb-3">
        <select value={typeFilter} onChange={e => setTypeFilter(e.target.value)}
          className="bg-gray-800 border border-gray-700 rounded-md px-2 py-1 text-xs text-white">
          <option value="">כל הסוגים</option>
          <option value="human">אנשים</option>
          <option value="ai_bot">לא-אנושיים</option>
        </select>
        <select value={catFilter} onChange={e => setCatFilter(e.target.value)}
          className="bg-gray-800 border border-gray-700 rounded-md px-2 py-1 text-xs text-white">
          <option value="">כל הקטגוריות</option>
          {(['ai', 'search', 'social', 'seo', 'other'] as BotCategory[]).map(c => (
            <option key={c} value={c}>{categoryLabel(c)}</option>
          ))}
        </select>
      </div>
      {loading ? <div className="py-8 text-center text-gray-500 text-sm">טוען…</div> : visits.length === 0 ? <Empty>אין כניסות</Empty> : (
        <Table head={['זמן', 'דף', 'סוג', 'כלי', 'קטגוריה']}
          rows={visits.map(v => [
            fmtTime(v.timestamp),
            <span key="p" dir="ltr" className="font-mono text-xs text-blue-300">{v.path}</span>,
            v.visitType === 'ai_bot' ? '🤖 בוט' : v.isReturning ? '👤 חוזר' : '👤 אדם',
            v.botName ?? '',
            v.botCategory ? categoryLabel(v.botCategory as BotCategory) : '',
          ])} />
      )}
      {pages > 1 && (
        <div className="flex gap-2 justify-center mt-3">
          <button disabled={page <= 1} onClick={() => load(page - 1)} className="text-xs px-3 py-1 rounded bg-gray-800 disabled:opacity-30">◀ הקודם</button>
          <span className="text-xs text-gray-400 self-center">{page} / {pages}</span>
          <button disabled={page >= pages} onClick={() => load(page + 1)} className="text-xs px-3 py-1 rounded bg-gray-800 disabled:opacity-30">הבא ▶</button>
        </div>
      )}
    </Card>
  )
}

// ── Requests Tab ──────────────────────────────────────────────────────────────

type FormState = { title: string; description: string; type: RequestType; priority: RequestPriority; pageUrl: string }

function RequestsTab() {
  const [requests, setRequests] = useState<DevRequest[]>([])
  const [showing, setShowing] = useState<string | null>(null)
  const [form, setForm] = useState<FormState>({ title: '', description: '', type: 'feature', priority: 'normal', pageUrl: '' })
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const [showForm, setShowForm] = useState(false)

  async function loadReqs() {
    const r = await fetch('/api/portal/requests')
    if (r.ok) setRequests((await r.json()).requests)
  }

  useEffect(() => { loadReqs() }, [])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.title.trim() || !form.description.trim()) return
    setBusy(true)
    const r = await fetch('/api/portal/requests', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    })
    if (r.ok) { setForm({ title: '', description: '', type: 'feature', priority: 'normal', pageUrl: '' }); setShowForm(false); loadReqs() }
    setBusy(false)
  }

  async function sendComment(id: string) {
    if (!comment.trim()) return
    setBusy(true)
    const r = await fetch(`/api/portal/requests/${id}/comments`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: comment }),
    })
    if (r.ok) { setComment(''); loadReqs() }
    setBusy(false)
  }

  const inp = 'w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500'

  return (
    <>
      <div className="flex justify-between items-center">
        <h2 className="text-sm font-semibold">בקשות פיתוח ({requests.length})</h2>
        <button onClick={() => setShowForm(s => !s)} className="text-xs bg-blue-700 hover:bg-blue-600 text-white px-3 py-1.5 rounded-lg">
          {showForm ? '✕ ביטול' : '+ בקשה חדשה'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={submit} className="bg-gray-900 rounded-xl border border-gray-800 p-5 space-y-3">
          <div className="grid gap-2 md:grid-cols-2">
            <div>
              <label className="block text-xs text-gray-400 mb-1">סוג</label>
              <select value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value as RequestType }))} className={inp}>
                <option value="bug">🐛 באג</option>
                <option value="feature">✨ פיצ׳ר חדש</option>
                <option value="content">📄 תוכן</option>
                <option value="other">❓ אחר</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">עדיפות</label>
              <select value={form.priority} onChange={e => setForm(f => ({ ...f, priority: e.target.value as RequestPriority }))} className={inp}>
                <option value="low">נמוכה</option>
                <option value="normal">רגילה</option>
                <option value="urgent">🔴 דחופה</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1">כותרת *</label>
            <input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} maxLength={120} placeholder="תיאור קצר של הבקשה" className={inp} />
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1">תיאור מלא *</label>
            <textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} maxLength={5000} rows={4} placeholder="תאר את הבקשה בפירוט…" className={`${inp} resize-y`} />
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1">קישור לדף רלוונטי (אופציונלי)</label>
            <input value={form.pageUrl} onChange={e => setForm(f => ({ ...f, pageUrl: e.target.value }))} placeholder="https://…" dir="ltr" className={inp} />
          </div>
          <button type="submit" disabled={busy || !form.title.trim() || !form.description.trim()}
            className="bg-blue-700 hover:bg-blue-600 disabled:opacity-40 text-white px-4 py-2 rounded-lg text-sm">
            {busy ? 'שולח…' : 'שלח בקשה'}
          </button>
        </form>
      )}

      {requests.length === 0 ? <Empty>אין בקשות פיתוח עדיין</Empty> : (
        <div className="space-y-3">
          {requests.map(req => (
            <div key={req.id} className={`bg-gray-900 rounded-xl border ${showing === req.id ? 'border-blue-800' : 'border-gray-800'} p-4`}>
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${statusColor(req.status)}`}>{statusLabel(req.status)}</span>
                    <span className="text-[10px] text-gray-500">{typeLabel(req.type)}</span>
                    {req.priority === 'urgent' && <span className="text-[10px] text-red-400">🔴 דחוף</span>}
                    <span className="text-[10px] text-gray-600">{fmtTime(req.createdAt)}</span>
                  </div>
                  <h3 className="mt-1 text-sm font-medium">{req.title}</h3>
                </div>
                <button onClick={() => setShowing(showing === req.id ? null : req.id)} className="text-xs text-blue-400 shrink-0">
                  {showing === req.id ? 'סגור' : 'פתח'}
                </button>
              </div>
              {showing === req.id && (
                <div className="mt-3 space-y-3">
                  <p className="text-sm text-gray-300 whitespace-pre-wrap">{req.description}</p>
                  {req.pageUrl && <a href={req.pageUrl} dir="ltr" target="_blank" rel="noreferrer" className="text-xs text-blue-400 hover:underline">{req.pageUrl}</a>}
                  {req.adminEstimate && <p className="text-xs text-gray-400">הערכת מנהל: <span className="text-gray-200">{req.adminEstimate}</span></p>}
                  {/* Comments */}
                  {req.comments.length > 0 && (
                    <div className="space-y-2 border-t border-gray-800 pt-3">
                      {req.comments.map(c => (
                        <div key={c.id} className={`rounded-lg p-3 text-sm ${c.author === 'admin' ? 'bg-blue-950/40 border border-blue-900' : 'bg-gray-800'}`}>
                          <div className="text-xs text-gray-500 mb-1">{c.author === 'admin' ? '👤 מנהל' : '💬 אתה'} · {fmtTime(c.createdAt)}</div>
                          <p className="text-gray-200 whitespace-pre-wrap">{c.text}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  {req.status !== 'done' && req.status !== 'rejected' && (
                    <div className="flex gap-2 border-t border-gray-800 pt-3">
                      <input value={comment} onChange={e => setComment(e.target.value)} placeholder="הוסף תגובה…" maxLength={2000}
                        className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500" />
                      <button disabled={busy || !comment.trim()} onClick={() => sendComment(req.id)}
                        className="bg-blue-700 hover:bg-blue-600 disabled:opacity-40 text-white px-3 py-2 rounded-lg text-sm">שלח</button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  )
}

// ── Settings Tab ──────────────────────────────────────────────────────────────

function SettingsTab({ site }: { site: string }) {
  const router = useRouter()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const origin = typeof window !== 'undefined' ? window.location.origin : ''

  const snippetNext = `// middleware.ts (Next.js)\nimport { NextRequest, NextResponse } from 'next/server'\nconst MONITOR = '${origin}'\nexport function middleware(req: NextRequest) {\n  fetch(\`\${MONITOR}/api/log-visit\`, {\n    method: 'POST',\n    headers: { 'Content-Type': 'application/json' },\n    body: JSON.stringify({ path: req.nextUrl.pathname, userAgent: req.headers.get('user-agent') ?? '', site: req.nextUrl.origin }),\n  }).catch(() => {})\n  return NextResponse.next()\n}\nexport const config = { matcher: ['/((?!_next|favicon.ico|api).*)'] }`

  const snippetScript = `<script src="${origin}/api/tracker.js" async></script>`

  async function changePassword(e: React.FormEvent) {
    e.preventDefault()
    if (next !== confirm) { setMsg({ ok: false, text: 'הסיסמאות אינן תואמות' }); return }
    if (next.length < 8) { setMsg({ ok: false, text: 'הסיסמה חייבת להכיל לפחות 8 תווים' }); return }
    setBusy(true); setMsg(null)
    const r = await fetch('/api/auth/password', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ current, next }),
    })
    const j = await r.json()
    setMsg({ ok: r.ok, text: r.ok ? 'הסיסמה עודכנה בהצלחה' : j.error ?? 'שגיאה' })
    if (r.ok) { setCurrent(''); setNext(''); setConfirm('') }
    setBusy(false)
  }

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' })
    router.push('/entry')
  }

  const inp = 'w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500'

  return (
    <div className="space-y-5">
      <Card title="🔑 החלפת סיסמה">
        <form onSubmit={changePassword} className="space-y-3 max-w-sm">
          <div><label className="block text-xs text-gray-400 mb-1">סיסמה נוכחית</label><input type="password" value={current} onChange={e => setCurrent(e.target.value)} className={inp} /></div>
          <div><label className="block text-xs text-gray-400 mb-1">סיסמה חדשה (לפחות 8 תווים)</label><input type="password" value={next} onChange={e => setNext(e.target.value)} className={inp} /></div>
          <div><label className="block text-xs text-gray-400 mb-1">אישור סיסמה חדשה</label><input type="password" value={confirm} onChange={e => setConfirm(e.target.value)} className={inp} /></div>
          {msg && <p className={`text-sm ${msg.ok ? 'text-green-400' : 'text-red-400'}`}>{msg.text}</p>}
          <button type="submit" disabled={busy || !current || !next || !confirm}
            className="bg-blue-700 hover:bg-blue-600 disabled:opacity-40 text-white px-4 py-2 rounded-lg text-sm">{busy ? 'מעדכן…' : 'עדכן סיסמה'}</button>
        </form>
      </Card>

      <Card title="📋 קוד הטמעה">
        <p className="text-xs text-gray-400 mb-3">הוסף לאתר שלך ({site}) אחת מהאפשרויות:</p>
        <div className="space-y-3">
          <div>
            <p className="text-xs text-gray-500 mb-1">Next.js — middleware.ts</p>
            <CopyBlock text={snippetNext} />
          </div>
          <div>
            <p className="text-xs text-gray-500 mb-1">HTML / Vite — לפני &lt;/body&gt;</p>
            <CopyBlock text={snippetScript} />
          </div>
        </div>
      </Card>

      <Card title="🚪 יציאה">
        <button onClick={logout} className="bg-gray-700 hover:bg-gray-600 text-white px-4 py-2 rounded-lg text-sm">התנתק</button>
      </Card>
    </div>
  )
}

// ── Shared UI ─────────────────────────────────────────────────────────────────

function Shell({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto max-w-5xl space-y-5 p-5" dir="rtl">{children}</main>
}

function Card({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-gray-800 bg-gray-900 p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-gray-100">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

function Kpi({ label, value, sub, delta: d, accent, blocked }: { label: string; value: string; sub?: string; delta?: number | null; accent?: boolean; blocked?: boolean }) {
  return (
    <div className={`rounded-xl border p-4 ${blocked ? 'border-red-800 bg-red-950/30' : accent ? 'border-orange-800 bg-orange-950/30' : 'border-gray-800 bg-gray-900'}`}>
      <div className="text-xs text-gray-400">{label}</div>
      <div className="mt-1 text-2xl font-bold tabular-nums">{value}</div>
      <div className="mt-1 flex gap-2 text-xs text-gray-500">
        {d != null && <span className={d >= 0 ? 'text-gray-300' : 'text-gray-400'}>{d >= 0 ? '▲' : '▼'} {Math.abs(d)}%</span>}
        {sub && <span>{sub}</span>}
      </div>
    </div>
  )
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-gray-800 bg-gray-950 px-3 py-2 text-center">
      <div className="text-lg font-bold tabular-nums">{value}</div>
      <div className="text-[11px] text-gray-500">{label}</div>
    </div>
  )
}

function Segmented<T extends string | number>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: [T, string][] }) {
  return (
    <div className="flex rounded-lg border border-gray-800 bg-gray-900 p-0.5">
      {options.map(([v, l]) => (
        <button key={String(v)} onClick={() => onChange(v)}
          className={`rounded-md px-3 py-1 text-xs ${v === value ? 'bg-gray-700 text-white' : 'text-gray-400 hover:text-gray-200'}`}>{l}</button>
      ))}
    </div>
  )
}

function Chip({ active, onClick, color, children }: { active: boolean; onClick: () => void; color: string; children: React.ReactNode }) {
  return (
    <button onClick={onClick}
      className="px-3 py-1 rounded-full text-xs border transition-colors"
      style={{ borderColor: active ? color : '#374151', background: active ? `${color}22` : 'transparent', color: active ? color : '#9ca3af' }}>
      {children}
    </button>
  )
}

function Table({ head, rows, foot, bars }: { head: string[]; rows: React.ReactNode[][]; foot?: React.ReactNode[]; bars?: number[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead><tr className="border-b border-gray-800 text-xs text-gray-400">{head.map((h, i) => <th key={i} className="whitespace-nowrap px-3 py-2 text-right font-normal">{h}</th>)}</tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-gray-800/40 hover:bg-gray-800/30">
              {r.map((c, j) => (
                <td key={j} className="whitespace-nowrap px-3 py-2 tabular-nums text-gray-200">
                  {j === 0 && bars ? (
                    <div className="flex items-center gap-2">
                      <span className="inline-block h-1.5 rounded-full" style={{ width: `${Math.max(4, bars[i] * 60)}px`, background: BOT }} />
                      {c}
                    </div>
                  ) : c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {foot && <tfoot><tr className="text-xs font-semibold text-gray-300">{foot.map((c, j) => <td key={j} className="whitespace-nowrap px-3 py-2 tabular-nums">{c}</td>)}</tr></tfoot>}
      </table>
    </div>
  )
}

function RankList({ items, empty }: { items: { path: string; count: number }[]; empty: string }) {
  if (!items.length) return <Empty>{empty}</Empty>
  const max = items[0].count
  return (
    <ul className="space-y-2">
      {items.map(i => (
        <li key={i.path} className="text-xs">
          <div className="mb-1 flex justify-between gap-2">
            <span dir="ltr" className="truncate font-mono text-blue-300">{i.path}</span>
            <span className="tabular-nums text-gray-300">{fmt(i.count)}</span>
          </div>
          <div className="h-1.5 rounded-full bg-gray-800"><div className="h-1.5 rounded-full bg-gray-500" style={{ width: `${(i.count / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  )
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-8 text-center text-xs text-gray-500">{children}</p>
}

function CopyBlock({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="relative">
      <pre className="bg-gray-800 rounded-lg px-4 py-3 text-xs text-green-300 font-mono overflow-x-auto" dir="ltr">{text}</pre>
      <button onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000) }}
        className="absolute top-2 left-2 bg-gray-700 hover:bg-gray-600 text-white text-xs px-2 py-1 rounded">
        {copied ? '✓' : 'העתק'}
      </button>
    </div>
  )
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const fmt = (n: number) => n.toLocaleString('he-IL')

function fmtMoney(n: number, cur: string) {
  return `${cur}${n.toLocaleString('he-IL', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`
}

function fmtDuration(sec: number) {
  const s = Math.round(sec)
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60
  return h ? `${fmt(h)} שע׳ ${m} ד׳` : m ? `${m} ד׳ ${r} שנ׳` : `${r} שנ׳`
}

function delta(cur: number, prev: number): number | null {
  if (!prev) return null
  return Math.round(((cur - prev) / prev) * 100)
}

const HE_MONTHS = ['ינו׳', 'פבר׳', 'מרץ', 'אפר׳', 'מאי', 'יוני', 'יולי', 'אוג׳', 'ספט׳', 'אוק׳', 'נוב׳', 'דצמ׳']
function fmtMonth(m: string) { const [y, mm] = m.split('-'); return `${HE_MONTHS[Number(mm) - 1]} ${y.slice(2)}` }
function fmtDay(d: string) { const [, m, day] = d.split('-'); return `${Number(day)}/${Number(m)}` }
function fmtTime(iso: string) {
  return new Intl.DateTimeFormat('he-IL', { timeZone: 'Asia/Jerusalem', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(iso))
}

function statusLabel(s: RequestStatus): string {
  return { new: 'חדשה', in_progress: 'בטיפול', waiting: 'ממתינה', done: 'הושלמה', rejected: 'נדחתה' }[s]
}

function statusColor(s: RequestStatus): string {
  return {
    new: 'bg-blue-900/60 text-blue-300',
    in_progress: 'bg-yellow-900/60 text-yellow-300',
    waiting: 'bg-purple-900/60 text-purple-300',
    done: 'bg-green-900/60 text-green-300',
    rejected: 'bg-red-900/60 text-red-300',
  }[s]
}

function typeLabel(t: RequestType): string {
  return { bug: '🐛 באג', feature: '✨ פיצ׳ר', content: '📄 תוכן', other: '❓ אחר' }[t]
}
