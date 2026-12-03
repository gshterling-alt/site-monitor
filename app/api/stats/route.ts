import { NextRequest, NextResponse } from 'next/server'
import { getDayStats } from '@/lib/visits'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const date = searchParams.get('date') ?? new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jerusalem',
  }).format(new Date())

  const stats = await getDayStats(date)
  return NextResponse.json(stats)
}
