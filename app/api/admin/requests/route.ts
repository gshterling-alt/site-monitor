import { NextRequest, NextResponse } from 'next/server'
import { listAllRequests, updateRequest } from '@/lib/requests'

export async function GET(req: NextRequest) {
  const sp = new URL(req.url).searchParams
  const host   = sp.get('host') ?? undefined
  const status = (sp.get('status') as Parameters<typeof listAllRequests>[0])?.status ?? undefined
  const all = await listAllRequests({ host, status })
  return NextResponse.json({ requests: all }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function PATCH(req: NextRequest) {
  const { host, id, status, adminEstimate } = await req.json()
  if (!host || !id) return NextResponse.json({ error: 'חסרים פרמטרים' }, { status: 400 })
  const updated = await updateRequest(host, id, { status, adminEstimate })
  if (!updated) return NextResponse.json({ error: 'לא נמצא' }, { status: 404 })
  return NextResponse.json({ ok: true, request: updated })
}
