import { NextResponse } from 'next/server'
import { getAll } from '@/lib/store'

export async function GET() {
  const visits = await getAll()
  const sites = [...new Set(visits.map(v => v.site).filter(Boolean))].sort()
  return NextResponse.json({ sites })
}
