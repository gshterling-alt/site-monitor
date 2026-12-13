import { NextRequest, NextResponse } from 'next/server'
import { verifySessionCookie, verifyAdminCookie, SESSION_COOKIE_NAME, ADMIN_COOKIE_NAME } from '@/lib/auth'

export async function GET(req: NextRequest) {
  if (verifyAdminCookie(req.cookies.get(ADMIN_COOKIE_NAME)?.value)) {
    return NextResponse.json({ type: 'admin' })
  }
  const host = verifySessionCookie(req.cookies.get(SESSION_COOKIE_NAME)?.value)
  if (host) {
    return NextResponse.json({ type: 'client', host })
  }
  return NextResponse.json({ type: 'none' })
}
