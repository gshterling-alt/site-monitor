import { NextRequest, NextResponse } from 'next/server'
import { verifySessionCookie, SESSION_COOKIE_NAME } from '@/lib/auth'
import { getClientByHost, visitsForSite } from '@/lib/clients'
import { monthlyAggregates, botFirstSeenMap } from '@/lib/aggregates'
import { summarize, parseDays } from '@/lib/clients'
import ExcelJS from 'exceljs'

export async function GET(req: NextRequest) {
  const host = verifySessionCookie(req.cookies.get(SESSION_COOKIE_NAME)?.value)
    ?? req.headers.get('x-portal-host')
  if (!host) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const client = await getClientByHost(host)
  if (!client) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const days = parseDays(new URL(req.url).searchParams.get('days'))
  const [visits, agg, fsMap] = await Promise.all([
    visitsForSite(client.site),
    monthlyAggregates(client.site),
    botFirstSeenMap(client.site),
  ])
  const data = summarize(client, visits, agg, days, fsMap)

  const wb = new ExcelJS.Workbook()
  wb.creator = 'Site Monitor'

  // Sheet 1: Summary
  const ws1 = wb.addWorksheet('סיכום')
  ws1.views = [{ rightToLeft: true }]
  ws1.addRow(['אתר', host])
  ws1.addRow(['תקופה', `${data.range.from} — ${data.range.to}`])
  ws1.addRow([])
  ws1.addRow(['מדד', 'ערך'])
  ws1.addRow(['סה״כ כניסות', data.totals.total])
  ws1.addRow(['אנשים', data.totals.humans])
  ws1.addRow(['לא-אנושיים', data.totals.bots])
  ws1.addRow(['ביקורי בוטים', data.totals.botSessions])
  ws1.addRow(['זמן כלים (שניות)', data.totals.botSeconds])

  // Sheet 2: Bots
  const ws2 = wb.addWorksheet('בוטים')
  ws2.views = [{ rightToLeft: true }]
  ws2.addRow(['שם', 'קטגוריה', 'כניסות', 'ביקורים', 'זמן (שנ׳)', 'התחיל לסרוק'])
  for (const b of data.bots) {
    ws2.addRow([b.name, b.category ?? '', b.visits, b.sessions, b.seconds, b.firstSeen ? new Date(b.firstSeen).toLocaleDateString('he-IL') : ''])
  }

  // Sheet 3: Daily
  const ws3 = wb.addWorksheet('יומי')
  ws3.views = [{ rightToLeft: true }]
  ws3.addRow(['תאריך', 'אנשים', 'לא-אנושיים'])
  for (const d of [...data.daily].reverse()) ws3.addRow([d.date, d.humans, d.bots])

  // Sheet 4: Monthly
  const ws4 = wb.addWorksheet('חודשי')
  ws4.views = [{ rightToLeft: true }]
  ws4.addRow(['חודש', 'אנשים', 'לא-אנושיים', 'זמן כלים (שנ׳)'])
  for (const m of [...data.monthly].reverse()) ws4.addRow([m.month, m.humans, m.bots, m.botSeconds])

  const buf = await wb.xlsx.writeBuffer()
  return new NextResponse(buf, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="report-${host}-${days}d.xlsx"`,
      'Cache-Control': 'no-store',
    },
  })
}
