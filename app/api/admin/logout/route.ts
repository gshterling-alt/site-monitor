import { NextResponse } from 'next/server'
import { clearCookie, ADMIN_COOKIE_NAME } from '@/lib/auth'

export async function POST() {
  const cookie = clearCookie(ADMIN_COOKIE_NAME)
  const res = NextResponse.json({ ok: true })
  res.cookies.set(cookie.name, cookie.value, cookie.options as Parameters<typeof res.cookies.set>[2])
  return res
}
