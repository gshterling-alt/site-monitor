import { NextRequest, NextResponse } from 'next/server'
import { statsForDate } from '@/lib/visits'
import { getByDate, dateKey } from '@/lib/store'
import ExcelJS from 'exceljs'
import path from 'path'
import fs from 'fs'

const HDR_BG  = 'FF1E3A5F'
const HDR_FG  = 'FFFFFFFF'
const BOT_BG  = 'FFFDE68A'
const HUM_BG  = 'FFD1FAE5'

export async function GET(req: NextRequest) {
  const date = new URL(req.url).searchParams.get('date') ?? dateKey()
  const visits = getByDate(date)
  const stats  = statsForDate(date)

  const wb = new ExcelJS.Workbook()
  wb.creator = 'Site Monitor'

  // ── Sheet 1: כניסות ──────────────────────────────────────────────────────
  const ws1 = wb.addWorksheet('כניסות')
  ws1.views = [{ rightToLeft: true }]
  ws1.columns = [
    { header: 'שעה',       key: 'time',      width: 22 },
    { header: 'נתיב',      key: 'path',      width: 32 },
    { header: 'סוג',       key: 'type',      width: 16 },
    { header: 'שם בוט',    key: 'bot',       width: 24 },
    { header: 'חוזר?',     key: 'ret',       width: 10 },
    { header: 'User Agent', key: 'ua',       width: 55 },
  ]
  styleHeader(ws1.getRow(1))

  for (const v of visits) {
    const row = ws1.addRow({
      time: fmtTime(v.timestamp),
      path: v.path,
      type: v.visitType === 'ai_bot' ? '🤖 בוט AI' : '👤 אדם',
      bot:  v.botName ?? '',
      ret:  v.isReturning ? 'כן' : 'לא',
      ua:   v.userAgent,
    })
    row.getCell('type').fill = solidFill(v.visitType === 'ai_bot' ? BOT_BG : HUM_BG)
  }

  // ── Sheet 2: סיכום ───────────────────────────────────────────────────────
  const ws2 = wb.addWorksheet('סיכום')
  ws2.views = [{ rightToLeft: true }]
  ws2.columns = [
    { header: 'מדד', key: 'k', width: 30 },
    { header: 'ערך', key: 'v', width: 20 },
  ]
  styleHeader(ws2.getRow(1))

  const rows: [string, string | number][] = [
    ['תאריך',          date],
    ['סה"כ כניסות',    stats.total],
    ['👤 אנשים',       stats.humans],
    ['🤖 בוטים AI',    stats.bots],
    ['מבקרים חוזרים', stats.returningVisitors],
    ['', ''],
    ['נתיבים פופולריים', ''],
    ...stats.topPaths.map(p => [p.path, p.count] as [string, number]),
    ['', ''],
    ['פירוט בוטים', ''],
    ...stats.botBreakdown.map(b => [b.name, b.count] as [string, number]),
  ]
  rows.forEach(([k, v]) => ws2.addRow({ k, v }))

  // ── Save locally + stream ─────────────────────────────────────────────────
  const dir = path.join(process.cwd(), 'reports')
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
  await wb.xlsx.writeFile(path.join(dir, `${date}.xlsx`))

  const buf = Buffer.from(await wb.xlsx.writeBuffer() as ArrayBuffer)
  return new NextResponse(buf, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="monitor-${date}.xlsx"`,
    },
  })
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmtTime(iso: string) {
  return new Intl.DateTimeFormat('he-IL', {
    timeZone: 'Asia/Jerusalem', dateStyle: 'short', timeStyle: 'medium',
  }).format(new Date(iso))
}

function styleHeader(row: ExcelJS.Row) {
  row.font = { bold: true, color: { argb: HDR_FG } }
  row.fill = solidFill(HDR_BG)
}

function solidFill(argb: string): ExcelJS.Fill {
  return { type: 'pattern', pattern: 'solid', fgColor: { argb } }
}
