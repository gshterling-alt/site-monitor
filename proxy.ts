import { NextRequest, NextResponse } from 'next/server'

// ── AI bot detection ──────────────────────────────────────────────────────────

const AI_BOTS = /GPTBot|ChatGPT-User|ChatGPT|OAI-SearchBot|openai|ClaudeBot|Claude-User|anthropic-ai|Googlebot|Google-Extended|Google-Read-Aloud|Google-InspectionTool|Google-Site-Verification|Google-Safety|AdsBot-Google|APIs-Google|Storebot-Google|PerplexityBot|cohere-ai|Meta-ExternalAgent|Amazonbot|YouBot|Bytespider/i

function blockedPage(botName: string): string {
  return `<!DOCTYPE html>
<html lang="he" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>האתר חסום</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: system-ui, sans-serif; background: #030712; color: #fff; min-height: 100vh; display: flex; align-items: center; justify-content: center; text-align: center; padding: 2rem; }
    .card { background: #111827; border: 1px solid #1f2937; border-radius: 1.5rem; padding: 3rem 2.5rem; max-width: 480px; width: 100%; }
    .icon { font-size: 3.5rem; margin-bottom: 1.25rem; }
    h1 { font-size: 1.5rem; font-weight: 700; margin-bottom: 0.75rem; }
    .subtitle { color: #6b7280; font-size: 0.95rem; line-height: 1.6; margin-bottom: 1.5rem; }
    .badge { display: inline-block; background: #1f2937; border: 1px solid #374151; color: #9ca3af; font-size: 0.75rem; padding: 0.35rem 0.85rem; border-radius: 999px; font-family: monospace; }
    .footer { margin-top: 2rem; color: #374151; font-size: 0.75rem; }
    .logo { font-size: 1rem; font-weight: 600; color: #3b82f6; margin-bottom: 1.5rem; }
  </style>
</head>
<body>
  <div class="card">
    <div class="logo">🔍 Site Monitor</div>
    <div class="icon">⛔</div>
    <h1>האתר חסום</h1>
    <p class="subtitle">אתר זה אינו זמין לכלי AI ומנועי סריקה.</p>
    <span class="badge">403 — Access Denied · ${botName}</span>
    <p class="footer">Site Monitor · Content Protection Active</p>
  </div>
</body>
</html>`
}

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

  const secret = process.env.SESSION_SECRET
    || (process.env.NODE_ENV === 'production' ? '' : 'dev-secret-not-for-production')
  if (!secret) return null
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
  const ua = req.headers.get('user-agent') ?? ''

  // Block AI bots before any auth check
  const botMatch = ua.match(AI_BOTS)
  if (botMatch) {
    return new NextResponse(blockedPage(botMatch[0]), {
      status: 200,
      headers: { 'content-type': 'text/html; charset=utf-8' },
    })
  }

  // Always open — tracking and auth endpoints
  if (
    pathname.startsWith('/api/log-visit') ||
    pathname.startsWith('/api/tracker.js') ||
    pathname.startsWith('/api/auth/') ||
    pathname.startsWith('/api/admin/login') ||
    pathname.startsWith('/api/admin/logout') ||
    pathname === '/api/cron' ||       // checks CRON_SECRET / admin session itself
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
    pathname.startsWith('/api/set-site')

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
  matcher: ['/((?!_next/static|_next/image|_vercel|favicon.ico).*)'],
}
