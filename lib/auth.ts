import { createHmac, createHash, randomBytes, scrypt, timingSafeEqual } from 'crypto'
import { promisify } from 'util'
import { Redis } from '@upstash/redis'
import type { Client } from './types'
import { listClients, getClientByHost, createClient as _createClient, updateClientAuth } from './clients'
import { hostOf } from './site'

const scryptAsync = promisify(scrypt)
const redis = Redis.fromEnv()

// ── Environment ───────────────────────────────────────────────────────────────

function getSecret(): string {
  const s = process.env.SESSION_SECRET
  if (!s) {
    if (process.env.NODE_ENV === 'production') throw new Error('SESSION_SECRET is not set')
    console.warn('[auth] SESSION_SECRET not set — using insecure dev default')
    return 'dev-secret-not-for-production'
  }
  return s
}

/** Initial client password, or null when not configured (then default logins are refused). */
export function defaultPassword(): string | null {
  return process.env.CLIENT_DEFAULT_PASSWORD || null
}

/** Constant-time string comparison. */
export function safeEqual(a: string, b: string): boolean {
  const digest = (s: string) => createHash('sha256').update(s).digest()
  return timingSafeEqual(digest(a), digest(b))
}

// ── Password hashing ──────────────────────────────────────────────────────────

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex')
  const derived = (await scryptAsync(password, salt, 32)) as Buffer
  return `${salt}:${derived.toString('hex')}`
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  const [salt, stored] = hash.split(':')
  if (!salt || !stored) return false
  try {
    const derived = (await scryptAsync(password, salt, 32)) as Buffer
    return timingSafeEqual(derived, Buffer.from(stored, 'hex'))
  } catch { return false }
}

// ── Rate limiting ─────────────────────────────────────────────────────────────

const RATE_WINDOW = 15 * 60  // 15 minutes in seconds
const RATE_MAX    = 5

export async function checkRateLimit(ip: string, host: string): Promise<boolean> {
  const key = `sm:rl:${ip}:${host}`
  const count = await redis.incr(key)
  if (count === 1) await redis.expire(key, RATE_WINDOW)
  return count <= RATE_MAX
}

// ── Login ─────────────────────────────────────────────────────────────────────

export async function loginClient(urlInput: string, password: string): Promise<Client | null> {
  const host = hostOf(urlInput)
  if (!host) return null

  let client = await getClientByHost(host)

  if (!client) {
    // Auto-create if the site has visits in aggregates
    const { getAll } = await import('./store')
    const all = await getAll()
    const hasSite = all.some(v => v.site && hostOf(v.site) === host)
    if (!hasSite) return null
    client = await _createClient({ name: host, site: host, pricePerVisit: 0, currency: '₪' })
  }

  const ok = client.passwordHash
    ? await verifyPassword(password, client.passwordHash)
    : password === defaultPassword()

  return ok ? client : null
}

// ── Session cookie ────────────────────────────────────────────────────────────

const SESSION_COOKIE = 'sm_session'
const ADMIN_COOKIE   = 'sm_admin'
const TTL_MS = 30 * 24 * 60 * 60 * 1000  // 30 days

function sign(payload: string): string {
  const sig = createHmac('sha256', getSecret()).update(payload).digest('base64url')
  return `${Buffer.from(payload).toString('base64url')}.${sig}`
}

function unsign(token: string): string | null {
  const dot = token.lastIndexOf('.')
  if (dot < 0) return null
  const payload = token.slice(0, dot)
  const sig = token.slice(dot + 1)
  const expected = createHmac('sha256', getSecret()).update(Buffer.from(payload, 'base64url').toString()).digest('base64url')
  if (!timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null
  return Buffer.from(payload, 'base64url').toString()
}

export function makeSessionCookie(host: string): { name: string; value: string; options: Record<string, string | boolean | number> } {
  const expires = Date.now() + TTL_MS
  const value = sign(`${host}|${expires}`)
  return {
    name: SESSION_COOKIE,
    value,
    options: {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: TTL_MS / 1000,
    },
  }
}

export function verifySessionCookie(cookieValue: string | undefined): string | null {
  if (!cookieValue) return null
  const payload = unsign(cookieValue)
  if (!payload) return null
  const [host, expiryStr] = payload.split('|')
  if (!host || !expiryStr) return null
  if (Date.now() > Number(expiryStr)) return null
  return host
}

export function makeAdminCookie(): { name: string; value: string; options: Record<string, string | boolean | number> } {
  const expires = Date.now() + TTL_MS
  const value = sign(`admin|${expires}`)
  return {
    name: ADMIN_COOKIE,
    value,
    options: {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: TTL_MS / 1000,
    },
  }
}

export function verifyAdminCookie(cookieValue: string | undefined): boolean {
  if (!cookieValue) return false
  const payload = unsign(cookieValue)
  if (!payload) return false
  const [role, expiryStr] = payload.split('|')
  return role === 'admin' && Date.now() <= Number(expiryStr)
}

export const SESSION_COOKIE_NAME = SESSION_COOKIE
export const ADMIN_COOKIE_NAME   = ADMIN_COOKIE

export function clearCookie(name: string): { name: string; value: string; options: Record<string, string | boolean | number> } {
  return { name, value: '', options: { httpOnly: true, path: '/', maxAge: 0 } }
}
