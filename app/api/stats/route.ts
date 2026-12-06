import { NextRequest, NextResponse } from 'next/server'
import { statsForDate } from '@/lib/visits'
import { dateKey } from '@/lib/store'

export async function GET(req: NextRequest) {
  const date = new URL(req.url).searchParams.get('date') ?? dateKey()
  return NextResponse.json(await statsForDate(date))
}
