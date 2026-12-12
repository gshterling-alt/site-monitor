import { NextRequest, NextResponse } from 'next/server'
import { makeAdminCookie } from '@/lib/auth'

export async function POST(req: NextRequest) {
  const { password } = await req.json()
  const adminPass = process.env.ADMIN_PASSWORD ?? '123456'
  if (password !== adminPass) {
    return NextResponse.json({ error: 'סיסמה שגויה' }, { status: 401 })
  }
  const cookie = makeAdminCookie()
  const res = NextResponse.json({ ok: true })
  res.cookies.set(cookie.name, cookie.value, cookie.options as Parameters<typeof res.cookies.set>[2])
  return res
}
