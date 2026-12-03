import { NextResponse } from 'next/server'
import { getDayStats, getVisitsForDate } from '@/lib/visits'

// Called by Vercel Cron at 23:00 Israel time (20:00 UTC)
export async function POST() {
  const yesterday = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' })
    .format(new Date(Date.now() - 24 * 60 * 60 * 1000))

  const stats = await getDayStats(yesterday)

  // Log to console (visible in Vercel logs)
  console.log(`[cron] Daily report for ${yesterday}:`, JSON.stringify(stats))

  return NextResponse.json({ ok: true, date: yesterday, stats })
}
