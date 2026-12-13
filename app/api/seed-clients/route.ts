import { NextRequest, NextResponse } from 'next/server'
import { createClient, listClients } from '@/lib/clients'
import { hostOf } from '@/lib/site'

const SITES = [
  { name: 'Alias Game',             site: 'alias-game-alpha.vercel.app' },
  { name: 'Customer Route Planner', site: 'customer-route-planner.vercel.app' },
  { name: 'Dog Park App',           site: 'dog-park-app-iota.vercel.app' },
  { name: 'Pension Tracker',        site: 'pension-tracker-delta.vercel.app' },
  { name: 'Weddingz',               site: 'weddingz-ten.vercel.app' },
  { name: 'Trip Planner',           site: 'trip-planner-coral-five.vercel.app' },
  { name: 'Site Monitor',           site: 'site-monitor-gules.vercel.app' },
]

export async function GET(req: NextRequest) {
  if (req.nextUrl.searchParams.get('secret') !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const existing = await listClients()
  const existingSites = new Set(existing.map(c => hostOf(c.site) ?? c.site))

  const created: string[] = []
  for (const { name, site } of SITES) {
    if (existingSites.has(site)) { continue }
    await createClient({ name, site, pricePerVisit: 0, currency: '₪' })
    created.push(site)
  }

  return NextResponse.json({ created, skipped: SITES.length - created.length })
}
