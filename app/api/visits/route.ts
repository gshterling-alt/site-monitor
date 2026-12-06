import { NextRequest, NextResponse } from 'next/server'
import { recentVisits } from '@/lib/visits'

export async function GET(req: NextRequest) {
  const limit = Number(new URL(req.url).searchParams.get('limit') ?? '50')
  return NextResponse.json({ visits: await recentVisits(limit) })
}
