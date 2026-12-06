import { NextRequest, NextResponse } from 'next/server'
import { getConfig, setSiteUrl } from '@/lib/store'

export async function GET() {
  return NextResponse.json(await getConfig())
}

export async function POST(req: NextRequest) {
  const { siteUrl } = await req.json()
  if (!siteUrl) return NextResponse.json({ error: 'Missing siteUrl' }, { status: 400 })
  const cfg = await setSiteUrl(siteUrl)
  return NextResponse.json({ ok: true, ...cfg })
}
