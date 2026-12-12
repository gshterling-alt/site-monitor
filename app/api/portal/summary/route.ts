import { NextRequest, NextResponse } from 'next/server'
import { getClientByHost, parseDays, summarize, visitsForSite } from '@/lib/clients'
import { monthlyAggregates, botFirstSeenMap } from '@/lib/aggregates'
import { verifySessionCookie, SESSION_COOKIE_NAME } from '@/lib/auth'

const NO_STORE = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' }

export async function GET(req: NextRequest) {
  // Host from verified session (middleware already verified, but we re-read for the value)
  const host = verifySessionCookie(req.cookies.get(SESSION_COOKIE_NAME)?.value)
    ?? req.headers.get('x-portal-host')
  if (!host) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const client = await getClientByHost(host)
  if (!client) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const days = parseDays(new URL(req.url).searchParams.get('days'))
  const [visits, agg, firstSeenMap] = await Promise.all([
    visitsForSite(client.site),
    monthlyAggregates(client.site),
    botFirstSeenMap(client.site),
  ])

  return NextResponse.json(summarize(client, visits, agg, days, firstSeenMap), { headers: NO_STORE })
}
