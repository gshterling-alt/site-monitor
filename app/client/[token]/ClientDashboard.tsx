'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ClientSummary, MonthRow } from '@/lib/types'
import LineChart, { Legend } from '@/components/LineChart'

const HUMAN   = '#338ced'
const BOT     = '#e76624'
const BLOCKED = '#dc2626'
const FORECAST_MONTHS = 6

export default function ClientDashboard({ token }: { token: string }) {
  const [days, setDays] = useState(30)
  const [data, setData] = useState<ClientSummary | null>(null)
  const [error, setError] = useState('')
  const [updated, setUpdated] = useState('')
  const [price, setPrice] = useState<number | null>(null)
  const [showTable, setShowTable] = useState(false)
  const [allRecent, setAllRecent] = useState(false)

  const load = useCallback(async () => {
    const r = await fetch(`/api/client/${encodeURIComponent(token)}?days=${days}`, { cache: 'no-store' })
    if (r.status === 404) { setError('הקישור אינו תקף. פנה למנהל המערכת לקבלת קישור חדש.'); return }
    if (!r.ok) { setError('שגיאה בטעינת הנתונים'); return }
    setError('')
    setData(await r.json())
    setUpdated(new Date().toLocaleTimeString('he-IL'))
  }, [token, days])

  useEffect(() => {
    load()
    const id = setInterval(load, 60_000)
    return () => clearInterval(id)
  }, [load])

  if (error) return <Shell><div className="rounded-xl border border-red-900 bg-red-950/40 p-6 text-center text-red-300">{error}</div></Shell>
  if (!data) return <Shell><div className="py-24 text-center text-gray-500">טוען נתונים…</div></Shell>

  const p = price ?? data.client.pricePerVisit
  const cur = data.client.currency
  const t = data.totals
  const host = (() => { try { return new URL(data.client.site).hostname } catch { return data.client.site } })()

  return (
    <Shell>
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs text-gray-500">דוח כניסות לאתר</p>
          <h1 className="text-2xl font-bold">{data.client.name}</h1>
          <p className="text-sm text-gray-400" dir="ltr">{host}</p>
        </div>
        <div className="flex items-center gap-2">
          <Segmented value={days} onChange={setDays} options={[[1, 'היום'], [7, '7 ימים'], [30, '30 ימים'], [90, '90 ימים']]} />
          {updated && <span className="text-xs text-gray-500">עודכן {updated}</span>}
        </div>
      </header>

      {/* KPIs */}
      <section className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <Kpi label="🤖 כניסות לא-אנושיות" value={fmt(t.bots)} delta={delta(t.bots, data.previous.bots)} accent />
        <Kpi label="⏱ זמן הכלים באתר (משוער)" value={fmtDuration(t.botSeconds)}
          sub={t.botSessions ? `${fmt(t.botSessions)} ביקורים · ממוצע ${fmtDuration(t.botSeconds / t.botSessions)}` : undefined} />
        <Kpi label={`💰 סה״כ לפי ${fmtMoney(p, cur)} לכניסה`} value={fmtMoney(t.bots * p, cur)} />
        <Kpi label="👤 כניסות אנשים" value={fmt(t.humans)} delta={delta(t.humans, data.previous.humans)} />
        <Kpi label="מבקרים ייחודיים" value={fmt(t.uniqueVisitors)} sub={`${t.returningPct}% חוזרים`} />
        <Kpi label="סה״כ כניסות" value={fmt(t.total)} delta={delta(t.total, data.previous.total)} />
        <Kpi label="🚫 בוטים שנחסמו" value={fmt(t.blocked)}
          sub={t.bots && t.blocked > 0 ? `${Math.round((t.blocked / t.bots) * 100)}% מכלל הבוטים` : 'אין חסימות בתקופה זו'}
          blocked={t.blocked > 0} />
      </section>
      <p className="-mt-2 text-xs text-gray-500">השינוי באחוזים הוא לעומת {days} הימים שלפני כן.</p>

      {/* Daily chart */}
      <Card title={`כניסות ביום — אנשים מול כלים לא-אנושיים (${days} ימים)`}
        action={<button onClick={() => setShowTable(s => !s)} className="text-xs text-blue-400 hover:underline">{showTable ? 'הצג גרף' : 'הצג כטבלה'}</button>}>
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

      {/* Bots */}
      <Card title="מי נכנס לאתר — כלים ומנועי AI"
        action={
          <label className="flex items-center gap-2 text-xs text-gray-400">
            מחיר לכניסה
            <input type="number" min={0} step={0.01} value={p} dir="ltr"
              onChange={e => setPrice(Math.max(0, Number(e.target.value) || 0))}
              className="w-20 rounded-md border border-gray-700 bg-gray-800 px-2 py-1 text-white focus:border-blue-500 focus:outline-none" />
            {cur}
          </label>
        }>
        {data.bots.length === 0 ? <Empty>לא נרשמו כניסות לא-אנושיות בתקופה זו</Empty> : (
          <Table
            head={['כלי / בוט', 'כניסות', 'ביקורים', 'זמן באתר', 'ממוצע לביקור', 'עלות']}
            rows={data.bots.map(b => [
              b.name, fmt(b.visits), fmt(b.sessions), fmtDuration(b.seconds),
              fmtDuration(b.sessions ? b.seconds / b.sessions : 0), fmtMoney(b.visits * p, cur),
            ])}
            foot={['סה״כ', fmt(t.bots), fmt(t.botSessions), fmtDuration(t.botSeconds), '', fmtMoney(t.bots * p, cur)]}
            bars={data.bots.map(b => b.visits / data.bots[0].visits)}
          />
        )}
        <p className="mt-3 text-xs text-gray-500">
          ״ביקור״ הוא רצף כניסות של אותו כלי בהפרש של עד 30 דקות. זמן באתר = מהכניסה הראשונה עד האחרונה בביקור (כניסה בודדת נספרת כ-0).
        </p>
      </Card>

      <div className="grid gap-5 md:grid-cols-2">
        <Card title="הדפים שהכלים סורקים"><RankList items={data.topBotPaths} empty="אין נתונים" /></Card>
        <Card title="הדפים הפופולריים אצל אנשים"><RankList items={data.topPaths} empty="אין נתונים" /></Card>
      </div>

      <Forecast monthly={data.monthly} price={p} currency={cur} />

      <Monthly token={token} monthly={data.monthly} price={p} currency={cur} />

      {/* Recent */}
      <Card title="כניסות אחרונות"
        action={data.recent.length > 15 && (
          <button onClick={() => setAllRecent(a => !a)} className="text-xs text-blue-400 hover:underline">
            {allRecent ? 'הצג פחות' : `הצג הכל (${data.recent.length})`}
          </button>
        )}>
        {data.recent.length === 0 ? <Empty>אין כניסות בתקופה זו</Empty> : (
          <Table head={['זמן', 'דף', 'סוג', 'סטטוס', 'כלי']}
            rows={(allRecent ? data.recent : data.recent.slice(0, 15)).map(v => {
              const isBlocked = v.path.startsWith('[חסום]')
              const displayPath = isBlocked ? v.path.replace('[חסום] ', '') : v.path
              return [
                fmtTime(v.timestamp),
                <span key="p" dir="ltr" className="font-mono text-blue-300">{displayPath}</span>,
                v.visitType === 'ai_bot' ? '🤖 לא-אנושי' : v.isReturning ? '👤 אדם · חוזר' : '👤 אדם',
                isBlocked
                  ? <span key="s" className="inline-flex items-center gap-1 rounded-full bg-red-900/50 border border-red-700/50 px-2 py-0.5 text-xs font-medium text-red-300">🚫 חסום</span>
                  : <span key="s" className="inline-flex items-center gap-1 rounded-full bg-green-900/30 border border-green-800/40 px-2 py-0.5 text-xs font-medium text-green-400">✅ נכנס</span>,
                v.botName ?? '',
              ]
            })} />
        )}
      </Card>

      <footer className="pb-6 text-center text-xs text-gray-600">Site Monitor · הנתונים מתעדכנים כל דקה</footer>
    </Shell>
  )
}

// ── Forecast ─────────────────────────────────────────────────────────────────

function Forecast({ monthly, price, currency }: { monthly: MonthRow[]; price: number; currency: string }) {
  const model = useMemo(() => buildBase(monthly), [monthly])
  const [growth, setGrowth] = useState<number | null>(null)
  const g = growth ?? model.suggested

  if (!model.base) {
    return <Card title="צפי כניסות לא-אנושיות לחודשים הבאים"><Empty>אין עדיין מספיק נתונים לצפי. הצפי יופיע אחרי שיצטברו כניסות של כלים לאתר.</Empty></Card>
  }

  const future = Array.from({ length: FORECAST_MONTHS }, (_, i) => {
    const month = addMonths(model.baseMonth, i + 1)
    const bots = Math.round(model.base * Math.pow(1 + g / 100, i + 1))
    return { month, bots, seconds: bots * model.secPerVisit, cost: bots * price }
  })
  // Actual = completed months only; the current (partial) month is part of the forecast.
  const history = monthly.filter(m => m.month < model.currentMonth).slice(-12)
  const projected = model.baseMonth === model.currentMonth ? [{ month: model.baseMonth, bots: Math.round(model.base) }] : []
  const labels = [...history.map(m => m.month), ...projected.map(p => p.month), ...future.map(f => f.month)]
  const actual: (number | null)[] = [...history.map(m => m.bots), ...projected.map(() => null), ...future.map(() => null)]
  const fc: (number | null)[] = [
    ...history.map((m, i) => (i === history.length - 1 ? m.bots : null)),
    ...projected.map(p => p.bots),
    ...future.map(f => f.bots),
  ]
  const total = future.reduce((s, f) => s + f.bots, 0)

  return (
    <Card title={`צפי כניסות לא-אנושיות ל-${FORECAST_MONTHS} החודשים הבאים`}>
      <div className="mb-4 grid gap-4 md:grid-cols-[1fr_auto] md:items-end">
        <div>
          <label className="mb-1 block text-xs text-gray-400">
            קצב גדילה חודשי של שימוש בכלי AI: <b className="text-white">{g > 0 ? '+' : ''}{g}%</b>
          </label>
          <input type="range" min={-10} max={40} step={1} value={g} onChange={e => setGrowth(Number(e.target.value))}
            className="w-full accent-orange-500" aria-label="קצב גדילה חודשי" />
          <p className="mt-1 text-xs text-gray-500">
            {model.observed != null
              ? <>הגדילה שנמדדה באתר שלך: <b className="text-gray-300">{model.observed > 0 ? '+' : ''}{model.observed}%</b> בחודש (לפי {model.monthsUsed} חודשים). </>
              : <>עדיין אין מספיק חודשים למדידת קצב גדילה באתר, ולכן ברירת המחדל היא {model.suggested}% בחודש. </>}
            אפשר להזיז את הסליידר כדי לבדוק תרחישים.
            {growth != null && <button onClick={() => setGrowth(null)} className="mr-1 text-blue-400 hover:underline">איפוס</button>}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3 text-center">
          <MiniStat label={`כניסות צפויות (${FORECAST_MONTHS} ח׳)`} value={fmt(total)} />
          <MiniStat label="עלות צפויה" value={fmtMoney(total * price, currency)} />
        </div>
      </div>

      <Legend items={[{ name: 'בפועל', color: BOT }, { name: 'צפי', color: BOT, dashed: true }]} />
      <LineChart ariaLabel="צפי כניסות לא-אנושיות" labels={labels} formatLabel={fmtMonth}
        series={[
          { name: 'בפועל', color: BOT, values: actual },
          { name: 'צפי', color: BOT, values: fc, dashFrom: 0 },
        ]} />

      <div className="mt-4">
        <Table head={['חודש', 'כניסות צפויות', 'זמן כלים צפוי', 'עלות צפויה']}
          rows={[
            ...projected.map(p => [`${fmtMonth(p.month)} (החודש, צפי לסוף החודש)`, fmt(p.bots), fmtDuration(p.bots * model.secPerVisit), fmtMoney(p.bots * price, currency)]),
            ...future.map(f => [fmtMonth(f.month), fmt(f.bots), fmtDuration(f.seconds), fmtMoney(f.cost, currency)]),
          ]} />
      </div>
      <p className="mt-3 text-xs text-gray-500">
        הצפי מבוסס על {model.baseLabel} ({fmt(Math.round(model.base))} כניסות), כשכל חודש גדל בקצב שנבחר. זו הערכה ולא התחייבות.
      </p>
    </Card>
  )
}

function buildBase(monthly: MonthRow[]) {
  const now = new Date()
  const cur = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(now).slice(0, 7)
  const dayOfMonth = Number(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem', day: '2-digit' }).format(now))
  const [y, m] = cur.split('-').map(Number)
  const daysInMonth = new Date(y, m, 0).getDate()

  const full = monthly.filter(r => r.month < cur && r.bots > 0)
  const curRow = monthly.find(r => r.month === cur)
  const totalBots = monthly.reduce((s, r) => s + r.bots, 0)
  const totalSec = monthly.reduce((s, r) => s + r.botSeconds, 0)
  const secPerVisit = totalBots ? totalSec / totalBots : 0

  // Base: projected current month (if a few days in), else the last full month.
  let base = 0, baseMonth = cur, baseLabel = ''
  if (curRow && curRow.bots > 0 && dayOfMonth >= 5) {
    base = (curRow.bots / dayOfMonth) * daysInMonth
    baseLabel = `קצב החודש הנוכחי (${dayOfMonth} ימים ראשונים)`
  } else if (full.length) {
    const last = full[full.length - 1]
    base = last.bots; baseMonth = last.month; baseLabel = `חודש ${fmtMonth(last.month)}`
  } else if (curRow && curRow.bots > 0) {
    base = (curRow.bots / dayOfMonth) * daysInMonth
    baseLabel = `קצב החודש הנוכחי (${dayOfMonth} ימים ראשונים — הערכה גסה)`
  }

  // Observed monthly growth: geometric mean over the last full months.
  const recent = full.slice(-6)
  let observed: number | null = null
  if (recent.length >= 3) {
    const r = Math.pow(recent[recent.length - 1].bots / recent[0].bots, 1 / (recent.length - 1)) - 1
    observed = Math.round(Math.max(-10, Math.min(40, r * 100)))
  }
  return { base, baseMonth, currentMonth: cur, baseLabel, secPerVisit, observed, monthsUsed: recent.length, suggested: observed ?? 10 }
}

// ── Monthly summary ──────────────────────────────────────────────────────────

function Monthly({ token, monthly, price, currency }: { token: string; monthly: MonthRow[]; price: number; currency: string }) {
  const months = [...monthly].reverse()
  const [sel, setSel] = useState(months[0]?.month ?? '')
  useEffect(() => { if (!sel && months[0]) setSel(months[0].month) }, [sel, months])

  return (
    <Card title="סיכום חודשי"
      action={months.length > 0 && (
        <div className="flex items-center gap-2">
          <select value={sel} onChange={e => setSel(e.target.value)}
            className="rounded-md border border-gray-700 bg-gray-800 px-2 py-1 text-xs text-white">
            {months.map(m => <option key={m.month} value={m.month}>{fmtMonth(m.month)}</option>)}
          </select>
          <a href={`/api/client/${encodeURIComponent(token)}/report?month=${sel}`}
            className="rounded-lg bg-green-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-green-600">⬇ הורד דוח Excel</a>
        </div>
      )}>
      {months.length === 0 ? <Empty>אין עדיין נתונים חודשיים</Empty> : (
        <Table head={['חודש', 'אנשים', 'לא-אנושיים', '⛔ נחסמו', '% חסימה', 'זמן כלים באתר', 'עלות']}
          rows={months.map(m => {
            const blockedPct = m.bots ? Math.round((m.blocked / m.bots) * 100) : 0
            return [
              fmtMonth(m.month),
              fmt(m.humans),
              fmt(m.bots),
              <span key="b" className={m.blocked > 0 ? 'text-red-400 font-medium' : ''}>{fmt(m.blocked)}</span>,
              <span key="p" className={blockedPct > 0 ? 'text-red-400' : 'text-gray-500'}>{blockedPct}%</span>,
              fmtDuration(m.botSeconds),
              fmtMoney(m.bots * price, currency),
            ]
          })} />
      )}
    </Card>
  )
}

// ── UI bits ──────────────────────────────────────────────────────────────────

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

function Kpi({ label, value, sub, delta, accent, blocked }: { label: string; value: string; sub?: string; delta?: number | null; accent?: boolean; blocked?: boolean }) {
  return (
    <div className={`rounded-xl border p-4 ${blocked ? 'border-red-800 bg-red-950/30' : accent ? 'border-orange-800 bg-orange-950/30' : 'border-gray-800 bg-gray-900'}`}>
      <div className="text-xs text-gray-400">{label}</div>
      <div className="mt-1 text-2xl font-bold tabular-nums">{value}</div>
      <div className="mt-1 flex gap-2 text-xs text-gray-500">
        {delta != null && <span className={delta >= 0 ? 'text-gray-300' : 'text-gray-400'}>{delta >= 0 ? '▲' : '▼'} {Math.abs(delta)}%</span>}
        {sub && <span>{sub}</span>}
      </div>
    </div>
  )
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-gray-800 bg-gray-950 px-3 py-2">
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

function Table({ head, rows, foot, bars }: { head: string[]; rows: React.ReactNode[][]; foot?: React.ReactNode[]; bars?: number[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-gray-800 text-xs text-gray-400">
            {head.map((h, i) => <th key={i} className="whitespace-nowrap px-3 py-2 text-right font-normal">{h}</th>)}
          </tr>
        </thead>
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
        {foot && (
          <tfoot>
            <tr className="text-xs font-semibold text-gray-300">
              {foot.map((c, j) => <td key={j} className="whitespace-nowrap px-3 py-2 tabular-nums">{c}</td>)}
            </tr>
          </tfoot>
        )}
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
          <div className="h-1.5 rounded-full bg-gray-800">
            <div className="h-1.5 rounded-full bg-gray-500" style={{ width: `${(i.count / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-8 text-center text-xs text-gray-500">{children}</p>
}

// ── Formatting ───────────────────────────────────────────────────────────────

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
function addMonths(m: string, n: number) {
  const [y, mm] = m.split('-').map(Number)
  const d = new Date(Date.UTC(y, mm - 1 + n, 1))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}
