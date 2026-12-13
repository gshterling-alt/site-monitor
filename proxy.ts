import { NextRequest, NextResponse } from 'next/server'

// ── Edge-compatible cookie verification (Web Crypto, no Node.js crypto) ───────

function b64urlDecode(s: string): ArrayBuffer {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '=='.slice(0, (4 - s.length % 4) % 4)
  const bin = atob(b64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return bytes.buffer
}

async function verifyCookie(value: string, role: 'client' | 'admin'): Promise<string | null> {
  const dot = value.lastIndexOf('.')
  if (dot < 0) return null
  const payload64 = value.slice(0, dot)
  const sig64 = value.slice(dot + 1)

  const secret = process.env.SESSION_SECRET ?? 'dev-secret-not-for-production'
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify'])

  let payload: string
  try {
    payload = new TextDecoder().decode(new Uint8Array(b64urlDecode(payload64)))
  } catch { return null }

  const sigBytes = b64urlDecode(sig64)
  const valid = await crypto.subtle.verify('HMAC', key, sigBytes, enc.encode(payload))
  if (!valid) return null

  const [subject, expiryStr] = payload.split('|')
  if (!subject || !expiryStr || Date.now() > Number(expiryStr)) return null

  if (role === 'admin' && subject !== 'admin') return null
  if (role === 'client' && subject === 'admin') return null
  return subject
}

// ── Route matcher ─────────────────────────────────────────────────────────────

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl

  // Always open — tracking and auth endpoints
  if (
    pathname.startsWith('/api/log-visit') ||
    pathname.startsWith('/api/tracker.js') ||
    pathname.startsWith('/api/auth/') ||
    pathname.startsWith('/api/admin/login') ||
    pathname.startsWith('/api/admin/logout') ||
    pathname.startsWith('/api/auth/') ||
    pathname === '/login' ||
    pathname === '/admin/login' ||
    pathname === '/entry' ||
    pathname.startsWith('/client/')   // legacy token links remain open
  ) {
    return NextResponse.next()
  }

  // Portal routes — require client session
  if (pathname.startsWith('/portal') || pathname.startsWith('/api/portal/')) {
    const host = await verifyCookie(req.cookies.get('sm_session')?.value ?? '', 'client')
    if (!host) {
      if (pathname.startsWith('/api/')) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
      return NextResponse.redirect(new URL('/entry', req.url))
    }
    const res = NextResponse.next()
    res.headers.set('x-portal-host', host)
    return res
  }

  // Admin routes — require admin session
  const isAdminRoute =
    pathname === '/' ||
    pathname.startsWith('/api/admin/') ||
    pathname.startsWith('/api/clients') ||
    pathname.startsWith('/api/visits') ||
    pathname.startsWith('/api/sites') ||
    pathname.startsWith('/api/stats') ||
    pathname.startsWith('/api/report') ||
    pathname.startsWith('/api/clear') ||
    pathname.startsWith('/api/set-site') ||
    pathname.startsWith('/api/cron')

  if (isAdminRoute) {
    const ok = await verifyCookie(req.cookies.get('sm_admin')?.value ?? '', 'admin')
    if (!ok) {
      if (pathname.startsWith('/api/')) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
      // Root path → unified entry page; other admin paths → admin login directly
      return NextResponse.redirect(new URL(pathname === '/' ? '/entry' : '/admin/login', req.url))
    }
    return NextResponse.next()
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
