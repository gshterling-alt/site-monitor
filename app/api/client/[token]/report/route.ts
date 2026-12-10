import { NextRequest, NextResponse } from 'next/server'
import ExcelJS from 'exceljs'
import { botBreakdown, getClient, mergeMonthly, visitsForSite } from '@/lib/clients'
import { monthlyAggregates } from '@/lib/aggregates'
import { dateKey } from '@/lib/store'

const HDR_BG = 'FF1E3A5F'
const HDR_FG = 'FFFFFFFF'
const BOT_BG = 'FFFDE68A'
const HUM_BG = 'FFD1FAE5'

/** Monthly Excel report for one client: ?month=YYYY-MM (default: current month). */
export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const client = await getClient(token)
  if (!client) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const q = new URL(req.url).searchParams.get('month') ?? ''
  const month = /^\d{4}-\d{2}$/.test(q) ? q : dateKey().slice(0, 7)

  const [siteVisits, agg] = await Promise.all([visitsForSite(client.site), monthlyAggregates(client.site)])
  const visits = siteVisits.filter(v => v.dateKey.startsWith(month))
  const monthly = mergeMonthly(agg, siteVisits)
  const row = monthly.find(m => m.month === month) ?? { month, humans: 0, bots: 0, botSeconds: 0 }
  const bots = botBreakdown(visits)
  const price = client.pricePerVisit
  const cur = client.currency
  const partial = visits.length < row.humans + row.bots

  const wb = new ExcelJS.Workbook()
  wb.creator = 'Site Monitor'

  // ── סיכום ──
  const ws = sheet(wb, 'סיכום', [['מדד', 34], ['ערך', 26]])
  const rows: [string, string | number][] = [
    ['לקוח', client.name],
    ['אתר', client.site],
    ['חודש', month],
    ['', ''],
    ['סה"כ כניסות', row.humans + row.bots],
    ['👤 כניסות אנשים', row.humans],
    ['🤖 כניסות לא-אנושיות (בוטים / כלי AI)', row.bots],
    ['⏱ זמן משוער של כלים באתר', fmtDuration(row.botSeconds)],
    [`מחיר לכניסה (${cur})`, price],
    [`💰 סה"כ לפי מחיר לכניסה (${cur})`, round2(row.bots * price)],
  ]
  rows.forEach(([k, v]) => ws.addRow([k, v]))
  if (partial) {
    ws.addRow([])
    ws.addRow(['הערה', 'חלק מהכניסות הגולמיות של החודש כבר לא שמורות; הסיכום מבוסס על מונים חודשיים'])
  }

  // ── לפי כלי ──
  const wsB = sheet(wb, 'לפי כלי', [['כלי / בוט', 28], ['כניסות', 12], ['ביקורים (סשנים)', 16], ['זמן באתר', 16], [`עלות (${cur})`, 14]])
  for (const b of bots) wsB.addRow([b.name, b.visits, b.sessions, fmtDuration(b.seconds), round2(b.visits * price)])

  // ── לפי יום ──
  const wsD = sheet(wb, 'לפי יום', [['תאריך', 14], ['אנשים', 10], ['בוטים', 10]])
  const days: Record<string, [number, number]> = {}
  for (const v of visits) {
    const d = (days[v.dateKey] ??= [0, 0])
    if (v.visitType === 'ai_bot') d[1]++; else d[0]++
  }
  Object.keys(days).sort().forEach(d => wsD.addRow([d, ...days[d]]))

  // ── כניסות ──
  const wsV = sheet(wb, 'כניסות', [['שעה', 22], ['נתיב', 32], ['סוג', 14], ['כלי / בוט', 24], ['חוזר?', 8]])
  for (const v of visits) {
    const r = wsV.addRow([
      fmtTime(v.timestamp), v.path,
      v.visitType === 'ai_bot' ? '🤖 לא-אנושי' : '👤 אדם',
      v.botName ?? '', v.isReturning ? 'כן' : 'לא',
    ])
    r.getCell(3).fill = solidFill(v.visitType === 'ai_bot' ? BOT_BG : HUM_BG)
  }

  // ── כל החודשים ──
  const wsM = sheet(wb, 'כל החודשים', [['חודש', 12], ['אנשים', 10], ['בוטים', 10], ['זמן כלים באתר', 16], [`עלות (${cur})`, 14]])
  for (const m of monthly) wsM.addRow([m.month, m.humans, m.bots, fmtDuration(m.botSeconds), round2(m.bots * price)])

  const buf = Buffer.from(await wb.xlsx.writeBuffer() as ArrayBuffer)
  const safe = client.name.replace(/[^\p{L}\p{N}_-]+/gu, '-')
  return new NextResponse(buf, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="report-${month}.xlsx"; filename*=UTF-8''${encodeURIComponent(`${safe}-${month}.xlsx`)}`,
      'Cache-Control': 'no-store',
    },
  })
}

function sheet(wb: ExcelJS.Workbook, name: string, cols: [string, number][]) {
  const ws = wb.addWorksheet(name)
  ws.views = [{ rightToLeft: true }]
  ws.columns = cols.map(([header, width]) => ({ header, width }))
  const h = ws.getRow(1)
  h.font = { bold: true, color: { argb: HDR_FG } }
  h.fill = solidFill(HDR_BG)
  return ws
}

function fmtDuration(sec: number) {
  const s = Math.round(sec)
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60
  return h ? `${h} שע׳ ${m} ד׳` : m ? `${m} ד׳ ${r} שנ׳` : `${r} שנ׳`
}

const round2 = (n: number) => Math.round(n * 100) / 100

function fmtTime(iso: string) {
  return new Intl.DateTimeFormat('he-IL', { timeZone: 'Asia/Jerusalem', dateStyle: 'short', timeStyle: 'medium' }).format(new Date(iso))
}

function solidFill(argb: string): ExcelJS.Fill {
  return { type: 'pattern', pattern: 'solid', fgColor: { argb } }
}
