import { NextRequest, NextResponse } from 'next/server'
import { verifySessionCookie, SESSION_COOKIE_NAME, hashPassword, verifyPassword, defaultPassword } from '@/lib/auth'
import { getClientByHost, updateClientAuth } from '@/lib/clients'

export async function POST(req: NextRequest) {
  const host = verifySessionCookie(req.cookies.get(SESSION_COOKIE_NAME)?.value)
  if (!host) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { current, next } = await req.json()
  if (!current || !next || next.length < 8) {
    return NextResponse.json({ error: 'סיסמה חדשה חייבת להכיל לפחות 8 תווים' }, { status: 400 })
  }

  const client = await getClientByHost(host)
  if (!client) return NextResponse.json({ error: 'לקוח לא נמצא' }, { status: 404 })

  const currentOk = client.passwordHash
    ? await verifyPassword(current, client.passwordHash)
    : current === defaultPassword()
  if (!currentOk) return NextResponse.json({ error: 'הסיסמה הנוכחית שגויה' }, { status: 401 })

  const hash = await hashPassword(next)
  await updateClientAuth(client.token, { passwordHash: hash })
  return NextResponse.json({ ok: true })
}
