import { NextRequest, NextResponse } from 'next/server'
import { verifySessionCookie, SESSION_COOKIE_NAME } from '@/lib/auth'
import { addComment } from '@/lib/requests'

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const host = verifySessionCookie(req.cookies.get(SESSION_COOKIE_NAME)?.value)
    ?? req.headers.get('x-portal-host')
  if (!host) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  const { text } = await req.json()
  if (!text?.trim()) return NextResponse.json({ error: 'תוכן ריק' }, { status: 400 })
  const updated = await addComment(host, id, 'client', text)
  if (!updated) return NextResponse.json({ error: 'בקשה לא נמצאה' }, { status: 404 })
  return NextResponse.json({ ok: true, request: updated })
}
