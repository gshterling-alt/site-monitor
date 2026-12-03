import { NextRequest, NextResponse } from 'next/server'
import { getVisitsForDate, getDayStats } from '@/lib/visits'
import ExcelJS from 'exceljs'
import path from 'path'
import fs from 'fs'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const date = searchParams.get('date') ?? new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jerusalem',
  }).format(new Date())

  const [visits, stats] = await Promise.all([
    getVisitsForDate(date),
    getDayStats(date),
  ])

  const wb = new ExcelJS.Workbook()
  wb.creator = 'Site Monitor'
  wb.created = new Date()

  // Sheet 1 — Visits
  const ws = wb.addWorksheet('כניסות')
  ws.views = [{ rightToLeft: true }]
  ws.columns = [
    { header: 'שעה', key: 'time', width: 20 },
    { header: 'נתיב', key: 'path', width: 30 },
    { header: 'סוג משתמש', key: 'type', width: 18 },
    { header: 'שם בוט', key: 'bot', width: 22 },
    { header: 'ביקור חוזר', key: 'returning', width: 14 },
    { header: 'User Agent', key: 'ua', width: 50 },
  ]

  ws.getRow(1).font = { bold: true }
  ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A5F' } }
  ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } }

  for (const v of visits) {
    const row = ws.addRow({
      time: new Intl.DateTimeFormat('he-IL', {
        timeZone: 'Asia/Jerusalem',
        dateStyle: 'short',
        timeStyle: 'medium',
      }).format(new Date(v.timestamp)),
      path: v.path,
      type: v.visitType === 'ai_bot' ? '🤖 בוט AI' : '👤 אדם',
      bot: v.botName ?? '',
      returning: v.isReturning ? 'כן' : 'לא',
      ua: v.userAgent,
    })

    row.getCell('type').fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: v.visitType === 'ai_bot' ? 'FFFDE68A' : 'FFD1FAE5' },
    }
  }

  // Sheet 2 — Summary
  const ws2 = wb.addWorksheet('סיכום')
  ws2.views = [{ rightToLeft: true }]
  ws2.columns = [{ header: 'מדד', key: 'k', width: 28 }, { header: 'ערך', key: 'v', width: 18 }]
  ws2.getRow(1).font = { bold: true }
  ws2.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A5F' } }
  ws2.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } }

  ws2.addRow({ k: 'תאריך', v: date })
  ws2.addRow({ k: 'סה"כ כניסות', v: stats.total })
  ws2.addRow({ k: 'אנשים', v: stats.humans })
  ws2.addRow({ k: 'בוטים AI', v: stats.bots })
  ws2.addRow({ k: 'מבקרים חוזרים', v: stats.returningVisitors })
  ws2.addRow({})
  ws2.addRow({ k: 'נתיבים פופולריים', v: '' })
  for (const p of stats.topPaths) ws2.addRow({ k: p.path, v: p.count })
  ws2.addRow({})
  ws2.addRow({ k: 'פירוט בוטים', v: '' })
  for (const b of stats.botBreakdown) ws2.addRow({ k: b.name, v: b.count })

  // Save locally
  const reportsDir = path.join(process.cwd(), 'reports')
  if (!fs.existsSync(reportsDir)) fs.mkdirSync(reportsDir, { recursive: true })
  const filePath = path.join(reportsDir, `${date}.xlsx`)
  await wb.xlsx.writeFile(filePath)

  // Return for download
  const buffer = await wb.xlsx.writeBuffer()
  return new NextResponse(buffer as unknown as BodyInit, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="site-monitor-${date}.xlsx"`,
    },
  })
}
