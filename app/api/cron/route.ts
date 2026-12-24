import { NextRequest, NextResponse } from 'next/server'
import { statsForDate } from '@/lib/visits'
import { dateKey } from '@/lib/store'
import { refreshIPRanges } from '@/lib/ip-ranges'
import { ADMIN_COOKIE_NAME, safeEqual, verifyAdminCookie } from '@/lib/auth'

export const maxDuration = 60

// Vercel sends "Authorization: Bearer <CRON_SECRET>" when CRON_SECRET is set.
function isAuthorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET
  const header = req.headers.get('authorization')
  if (secret && header && safeEqual(header, `Bearer ${secret}`)) return true
  return verifyAdminCookie(req.cookies.get(ADMIN_COOKIE_NAME)?.value)
}

// Vercel Cron always calls with GET; POST stays available for manual runs.
export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    if (!process.env.CRON_SECRET) console.error('[cron] CRON_SECRET is not set — scheduled runs are rejected')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const yesterday = dateKey(new Date(Date.now() - 86_400_000))
  const [stats, ipRanges] = await Promise.all([
    statsForDate(yesterday),
    refreshIPRanges(),
  ])
  console.log(`[cron] ${yesterday} →`, stats)
  console.log('[cron] IP ranges →', ipRanges)
  return NextResponse.json({ ok: true, stats, ipRanges })
}

export const POST = GET
