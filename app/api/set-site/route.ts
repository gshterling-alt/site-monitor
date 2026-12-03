import { NextRequest, NextResponse } from 'next/server'
import { getFirestore } from '@/lib/firebase'

export async function POST(req: NextRequest) {
  const { siteUrl } = await req.json()
  if (!siteUrl) return NextResponse.json({ error: 'Missing siteUrl' }, { status: 400 })

  const db = getFirestore()
  await db.collection('config').doc('monitor').set({ siteUrl, updatedAt: new Date().toISOString() })

  return NextResponse.json({ ok: true, siteUrl })
}

export async function GET() {
  const db = getFirestore()
  const doc = await db.collection('config').doc('monitor').get()
  return NextResponse.json({ siteUrl: doc.data()?.siteUrl ?? '' })
}
