import { NextRequest, NextResponse } from 'next/server'
import { addComment } from '@/lib/requests'

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { host, text } = await req.json()
  if (!host || !text?.trim()) return NextResponse.json({ error: 'חסרים פרמטרים' }, { status: 400 })
  const updated = await addComment(host, id, 'admin', text)
  if (!updated) return NextResponse.json({ error: 'לא נמצא' }, { status: 404 })
  return NextResponse.json({ ok: true, request: updated })
}
