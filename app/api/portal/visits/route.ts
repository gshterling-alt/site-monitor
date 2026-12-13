import { NextRequest, NextResponse } from 'next/server'
import { visitsForSite, lastDays } from '@/lib/clients'
import { verifySessionCookie, SESSION_COOKIE_NAME } from '@/lib/auth'
import { getClientByHost } from '@/lib/clients'
import type { BotCategory, VisitType } from '@/lib/types'

const PAGE_SIZE = 25

export async function GET(req: NextRequest) {
  const host = verifySessionCookie(req.cookies.get(SESSION_COOKIE_NAME)?.value)
    ?? req.headers.get('x-portal-host')
  if (!host) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const client = await getClientByHost(host)
  if (!client) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const sp = new URL(req.url).searchParams
  const type     = sp.get('type') as VisitType | null
  const category = sp.get('category') as BotCategory | null
  const path     = sp.get('path')
  const from     = sp.get('from')
  const to       = sp.get('to')
  const page     = Math.max(1, Number(sp.get('page') ?? 1))
  const format   = sp.get('format')

  let visits = await visitsForSite(client.site)

  if (type)     visits = visits.filter(v => v.visitType === type)
  if (category) visits = visits.filter(v => v.botCategory === category)
  if (path)     visits = visits.filter(v => v.path.includes(path))
  if (from)     visits = visits.filter(v => v.dateKey >= from)
  if (to)       visits = visits.filter(v => v.dateKey <= to)

  // Sort newest first
  visits = visits.sort((a, b) => b.timestamp.localeCompare(a.timestamp))

  if (format === 'csv') {
    const rows = [
      ['timestamp', 'dateKey', 'path', 'type', 'botName', 'category', 'isReturning'].join(','),
      ...visits.map(v => [
        v.timestamp, v.dateKey,
        `"${v.path.replace(/"/g, '""')}"`,
        v.visitType, v.botName ?? '', v.botCategory ?? '', String(v.isReturning),
      ].join(',')),
    ].join('\n')
    return new NextResponse(rows, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="visits-${host}.csv"`,
        'Cache-Control': 'no-store',
      },
    })
  }

  const total = visits.length
  const slice = visits.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  return NextResponse.json({ visits: slice, total, page, pages: Math.ceil(total / PAGE_SIZE) }, {
    headers: { 'Cache-Control': 'no-store' },
  })
}
