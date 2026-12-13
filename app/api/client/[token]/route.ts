import { NextRequest, NextResponse } from 'next/server'
import { getClient, parseDays, summarize, visitsForSite } from '@/lib/clients'
import { monthlyAggregates } from '@/lib/aggregates'

export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const client = await getClient(token)
  if (!client) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const days = parseDays(new URL(req.url).searchParams.get('days'))
  const [visits, agg] = await Promise.all([visitsForSite(client.site), monthlyAggregates(client.site)])
  return NextResponse.json(summarize(client, visits, agg, days), {
    headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
  })
}
