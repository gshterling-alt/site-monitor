import { NextResponse } from 'next/server'
import { statsForDate } from '@/lib/visits'
import { dateKey } from '@/lib/store'
import { refreshIPRanges } from '@/lib/ip-ranges'

export async function POST() {
  const yesterday = dateKey(new Date(Date.now() - 86_400_000))
  const [stats, ipResult] = await Promise.all([
    statsForDate(yesterday),
    refreshIPRanges(),
  ])
  console.log(`[cron] ${yesterday} →`, stats)
  console.log(`[cron] IP ranges → Google: ${ipResult.google}, OpenAI: ${ipResult.openai}`)
  return NextResponse.json({ ok: true, stats, ipRanges: ipResult })
}
