import { NextRequest, NextResponse } from 'next/server'
import { logVisit } from '@/lib/visits'
import { getConfig } from '@/lib/store'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, x-api-key',
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS })
}

export async function POST(req: NextRequest) {
  const { apiKey } = await getConfig()
  const incoming = req.headers.get('x-api-key')
  if (incoming !== apiKey) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await req.json()
  const { path, userAgent, site, visitorIp } = body
  if (!path || !userAgent) {
    return NextResponse.json({ error: 'Missing path or userAgent' }, { status: 400 })
  }

  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    req.headers.get('x-real-ip') ??
    '0.0.0.0'

  const visit = await logVisit({ path, userAgent, ip, site: site ?? '', visitorIp })
  return NextResponse.json({
    ok: true,
    id: visit.id,
    blocked: visit.accessResult === 'blocked',
    layer: visit.detectionLayer ?? null,
    botName: visit.botName ?? null,
  }, { headers: CORS })
}
