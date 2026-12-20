import { NextRequest, NextResponse } from 'next/server'

const SESSION_COOKIE = 'sm_session'
const ADMIN_COOKIE   = 'sm_admin'

const AI_BOTS = /GPTBot|ChatGPT-User|ChatGPT|OAI-SearchBot|openai|ClaudeBot|anthropic-ai|Google-Extended|PerplexityBot|cohere-ai|Meta-ExternalAgent|Amazonbot|YouBot|Bytespider/i

// API routes that bypass auth (they handle their own security)
const PUBLIC_API = [
  '/api/log-visit',
  '/api/tracker.js',
  '/api/auth/',
  '/api/admin/login',
  '/api/admin/logout',
  '/api/cron',
]

function detectBot(ua: string): string | null {
  const match = ua.match(AI_BOTS)
  return match ? match[0] : null
}

function blockedPage(botName: string): string {
  return `<!DOCTYPE html>
<html lang="he" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Site Monitor — Access Restricted</title>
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
    <h1>גישה חסומה</h1>
    <p class="subtitle">מערכת זו מוגנת ואינה זמינה לסוכני AI ומנועי סריקה אוטומטיים.<br />לגישה, אנא השתמש בדפדפן רגיל עם הרשאות מתאימות.</p>
    <span class="badge">403 — Access Denied · ${botName}</span>
    <p class="footer">Site Monitor · Content Protection Active</p>
  </div>
</body>
</html>`
}

async function verifyToken(token: string | undefined, secret: string): Promise<boolean> {
  if (!token) return false
  const dot = token.lastIndexOf('.')
  if (dot < 0) return false

  const payloadB64 = token.slice(0, dot)
  const sigB64     = token.slice(dot + 1)
  const toStd = (s: string) =>
    s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')

  let payloadStr: string
  try { payloadStr = atob(toStd(payloadB64)) } catch { return false }

  const enc = new TextEncoder()
  let sig: Uint8Array
  try { sig = Uint8Array.from(atob(toStd(sigB64)), c => c.charCodeAt(0)) } catch { return false }

  const key = await crypto.subtle.importKey(
    'raw', enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false, ['verify']
  )
  const valid = await crypto.subtle.verify('HMAC', key, sig, enc.encode(payloadStr))
  if (!valid) return false

  const expiry = payloadStr.split('|').at(-1)
  return !!expiry && Date.now() <= Number(expiry)
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl
  const ua = req.headers.get('user-agent') ?? ''

  // Next.js internals — always pass
  if (pathname.startsWith('/_next') || pathname === '/favicon.ico') {
    return NextResponse.next()
  }

  // Public API routes — pass (they handle their own security)
  if (PUBLIC_API.some(p => pathname.startsWith(p))) {
    return NextResponse.next()
  }

  // Block AI bots on all page and protected API routes
  const bot = detectBot(ua)
  if (bot) {
    return new NextResponse(blockedPage(bot), {
      status: 200,
      headers: { 'content-type': 'text/html; charset=utf-8' },
    })
  }

  // Entry page — no auth required
  if (pathname.startsWith('/entry')) {
    return NextResponse.next()
  }

  // All other routes — verify auth cookie
  const secret = process.env.SESSION_SECRET ?? 'dev-secret-not-for-production'
  const isAuth =
    (await verifyToken(req.cookies.get(ADMIN_COOKIE)?.value, secret)) ||
    (await verifyToken(req.cookies.get(SESSION_COOKIE)?.value, secret))

  if (!isAuth) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    return NextResponse.redirect(new URL('/entry', req.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next/static|_next/image).*)'],
}
