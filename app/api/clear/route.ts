import { NextResponse } from 'next/server'
import { clearAll } from '@/lib/store'

export async function POST() {
  await clearAll()
  return NextResponse.json({ ok: true })
}
