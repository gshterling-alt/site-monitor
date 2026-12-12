import { NextRequest, NextResponse } from 'next/server'
import { verifySessionCookie, SESSION_COOKIE_NAME } from '@/lib/auth'
import { createRequest, listRequestsForHost } from '@/lib/requests'
import type { RequestPriority, RequestType } from '@/lib/types'

const NO_STORE = { 'Cache-Control': 'no-store' }

export async function GET(req: NextRequest) {
  const host = verifySessionCookie(req.cookies.get(SESSION_COOKIE_NAME)?.value)
    ?? req.headers.get('x-portal-host')
  if (!host) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  return NextResponse.json({ requests: await listRequestsForHost(host) }, { headers: NO_STORE })
}

export async function POST(req: NextRequest) {
  const host = verifySessionCookie(req.cookies.get(SESSION_COOKIE_NAME)?.value)
    ?? req.headers.get('x-portal-host')
  if (!host) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { title, description, type, priority, pageUrl } = await req.json()

  if (!title?.trim() || !description?.trim()) {
    return NextResponse.json({ error: 'כותרת ותיאור חובה' }, { status: 400 })
  }
  const validTypes: RequestType[] = ['bug', 'feature', 'content', 'other']
  const validPriorities: RequestPriority[] = ['low', 'normal', 'urgent']
  if (!validTypes.includes(type)) return NextResponse.json({ error: 'סוג לא תקין' }, { status: 400 })
  if (!validPriorities.includes(priority)) return NextResponse.json({ error: 'עדיפות לא תקינה' }, { status: 400 })

  const request = await createRequest({ host, title, description, type, priority, pageUrl })
  return NextResponse.json({ ok: true, request }, { status: 201, headers: NO_STORE })
}
