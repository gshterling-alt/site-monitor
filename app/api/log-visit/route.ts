import { NextRequest, NextResponse } from 'next/server'
import { logVisit } from '@/lib/visits'
import { getConfig } from '@/lib/store'

export async function POST(req: NextRequest) {
  const { apiKey } = getConfig()
  const incoming = req.headers.get('x-api-key')
  if (incoming !== apiKey) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await req.json()
  const { path, userAgent, site } = body
  if (!path || !userAgent) {
    return NextResponse.json({ error: 'Missing path or userAgent' }, { status: 400 })
  }

  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    req.headers.get('x-real-ip') ??
    '0.0.0.0'

  const visit = await logVisit({ path, userAgent, ip, site: site ?? '' })
  return NextResponse.json({ ok: true, id: visit.id })
}
