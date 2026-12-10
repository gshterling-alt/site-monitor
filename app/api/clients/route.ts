import { NextRequest, NextResponse } from 'next/server'
import { createClient, deleteClient, listClients, updateClient } from '@/lib/clients'

export async function GET() {
  return NextResponse.json({ clients: await listClients() })
}

export async function POST(req: NextRequest) {
  const { name, site, pricePerVisit, currency } = await req.json()
  if (!name?.trim() || !site?.trim()) {
    return NextResponse.json({ error: 'Missing name or site' }, { status: 400 })
  }
  return NextResponse.json({ ok: true, client: await createClient({ name, site, pricePerVisit, currency }) })
}

export async function PATCH(req: NextRequest) {
  const { token, name, pricePerVisit, currency } = await req.json()
  if (!token) return NextResponse.json({ error: 'Missing token' }, { status: 400 })
  const client = await updateClient(token, { name, pricePerVisit, currency })
  if (!client) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json({ ok: true, client })
}

export async function DELETE(req: NextRequest) {
  const token = new URL(req.url).searchParams.get('token')
  if (!token) return NextResponse.json({ error: 'Missing token' }, { status: 400 })
  await deleteClient(token)
  return NextResponse.json({ ok: true })
}
