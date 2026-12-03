import { NextRequest, NextResponse } from 'next/server'
import { saveVisit } from '@/lib/visits'
import { classifyVisit } from '@/lib/classifier'

export async function POST(req: NextRequest) {
  const apiKey = req.headers.get('x-api-key')
  if (apiKey !== process.env.MONITOR_API_KEY) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { path, userAgent, site } = await req.json()
  if (!path || !userAgent) {
    return NextResponse.json({ error: 'Missing fields' }, { status: 400 })
  }

  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    req.headers.get('x-real-ip') ??
    '0.0.0.0'

  const { type, botName } = classifyVisit(userAgent)

  await saveVisit({
    path,
    userAgent,
    ip,
    visitType: type,
    botName,
    site: site ?? process.env.MONITORED_SITE ?? 'unknown',
  })

  return NextResponse.json({ ok: true })
}
