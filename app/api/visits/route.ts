import { NextRequest, NextResponse } from 'next/server'
import { recentVisits } from '@/lib/visits'
import { getByDate } from '@/lib/store'

export async function GET(req: NextRequest) {
  const params = new URL(req.url).searchParams
  const date = params.get('date')
  if (date) {
    return NextResponse.json({ visits: await getByDate(date) })
  }
  const limit = Number(params.get('limit') ?? '50')
  return NextResponse.json({ visits: await recentVisits(limit) })
}
