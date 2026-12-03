import { NextResponse } from 'next/server'
import { getRecentVisits } from '@/lib/visits'

export async function GET() {
  const visits = await getRecentVisits(50)
  return NextResponse.json({ visits })
}
