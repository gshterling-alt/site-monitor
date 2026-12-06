import { NextResponse } from 'next/server'
import { statsForDate } from '@/lib/visits'
import { dateKey } from '@/lib/store'

export async function POST() {
  const yesterday = dateKey(new Date(Date.now() - 86_400_000))
  const stats = await statsForDate(yesterday)
  console.log(`[cron] ${yesterday} →`, stats)
  return NextResponse.json({ ok: true, stats })
}
