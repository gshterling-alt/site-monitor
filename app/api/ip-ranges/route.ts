import { NextRequest, NextResponse } from 'next/server'
import { getIPRanges, refreshIPRanges } from '@/lib/ip-ranges'
import { getConfig } from '@/lib/store'

const CORS = { 'Access-Control-Allow-Origin': '*' }

// GET — middlewares fetch this once per hour
export async function GET(req: NextRequest) {
  const { apiKey } = await getConfig()
  if (req.headers.get('x-api-key') !== apiKey) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const ranges = await getIPRanges()
  return NextResponse.json(ranges, { headers: CORS })
}

// POST — trigger manual refresh (cron or admin)
export async function POST(req: NextRequest) {
  const { apiKey } = await getConfig()
  if (req.headers.get('x-api-key') !== apiKey) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const result = await refreshIPRanges()
  return NextResponse.json({ ok: true, ...result })
}
