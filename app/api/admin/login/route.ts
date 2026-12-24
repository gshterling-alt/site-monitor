import { NextRequest, NextResponse } from 'next/server'
import { checkRateLimit, makeAdminCookie, safeEqual } from '@/lib/auth'

export async function POST(req: NextRequest) {
  const adminUser = process.env.ADMIN_USERNAME || 'admin'
  const adminPass = process.env.ADMIN_PASSWORD
  if (!adminPass) {
    console.error('[admin] ADMIN_PASSWORD is not set — admin login is disabled')
    return NextResponse.json({ error: 'סיסמת מנהל לא הוגדרה בשרת (ADMIN_PASSWORD)' }, { status: 503 })
  }

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? req.headers.get('x-real-ip') ?? '0.0.0.0'
  if (!(await checkRateLimit(ip, '@admin'))) {
    return NextResponse.json({ error: 'יותר מדי ניסיונות — נסה שוב בעוד 15 דקות' }, { status: 429 })
  }

  const { username, password } = await req.json()
  const userOk = safeEqual(String(username ?? ''), adminUser)
  const passOk = safeEqual(String(password ?? ''), adminPass)
  if (!userOk || !passOk) {
    return NextResponse.json({ error: 'שם משתמש או סיסמה שגויים' }, { status: 401 })
  }
  const cookie = makeAdminCookie()
  const res = NextResponse.json({ ok: true })
  res.cookies.set(cookie.name, cookie.value, cookie.options as Parameters<typeof res.cookies.set>[2])
  return res
}
