import { NextRequest, NextResponse } from 'next/server'
import { loginClient, checkRateLimit, makeSessionCookie } from '@/lib/auth'

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? req.headers.get('x-real-ip') ?? '0.0.0.0'
  const { url: urlInput, password } = await req.json()

  if (!urlInput || !password) {
    return NextResponse.json({ error: 'שדות חסרים' }, { status: 400 })
  }

  const { hostOf } = await import('@/lib/site')
  const host = hostOf(urlInput)

  const allowed = await checkRateLimit(ip, host)
  if (!allowed) {
    return NextResponse.json({ error: 'יותר מדי ניסיונות — נסה שוב בעוד 15 דקות' }, { status: 429 })
  }

  const client = await loginClient(urlInput, password)
  if (!client) {
    return NextResponse.json({ error: 'אתר לא מוכר או סיסמה שגויה' }, { status: 401 })
  }

  const cookie = makeSessionCookie(host)
  const res = NextResponse.json({ ok: true })
  res.cookies.set(cookie.name, cookie.value, cookie.options as Parameters<typeof res.cookies.set>[2])
  return res
}
