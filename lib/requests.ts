import { Redis } from '@upstash/redis'
import { randomBytes } from 'crypto'
import type { DevRequest, RequestComment, RequestPriority, RequestStatus, RequestType } from './types'

const redis = Redis.fromEnv()

function reqKey(host: string) { return `sm:req:${host}` }
const INDEX_KEY = 'sm:req:index'

// ── Create / Read ─────────────────────────────────────────────────────────────

export async function createRequest(input: {
  host: string
  title: string
  description: string
  type: RequestType
  priority: RequestPriority
  pageUrl?: string
}): Promise<DevRequest> {
  const req: DevRequest = {
    id: randomBytes(8).toString('hex'),
    host: input.host,
    title: input.title.slice(0, 120).trim(),
    description: input.description.slice(0, 5000).trim(),
    type: input.type,
    priority: input.priority,
    pageUrl: input.pageUrl?.slice(0, 500).trim() || undefined,
    status: 'new',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    comments: [],
  }
  await redis.hset(reqKey(input.host), { [req.id]: req })
  await redis.zadd(INDEX_KEY, { score: Date.now(), member: `${input.host}:${req.id}` })
  return req
}

export async function listRequestsForHost(host: string): Promise<DevRequest[]> {
  const all = await redis.hgetall<Record<string, DevRequest>>(reqKey(host))
  return Object.values(all ?? {}).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

export async function listAllRequests(opts?: { status?: RequestStatus; host?: string }): Promise<DevRequest[]> {
  const members = await redis.zrange<string[]>(INDEX_KEY, 0, -1, { rev: true })
  const results: DevRequest[] = []
  for (const m of members) {
    const [host, id] = m.split(':')
    if (opts?.host && opts.host !== host) continue
    const req = await redis.hget<DevRequest>(reqKey(host), id)
    if (!req) continue
    if (opts?.status && req.status !== opts.status) continue
    results.push(req)
  }
  return results
}

export async function getRequest(host: string, id: string): Promise<DevRequest | null> {
  return redis.hget<DevRequest>(reqKey(host), id)
}

export async function updateRequest(host: string, id: string, patch: Partial<Pick<DevRequest, 'status' | 'adminEstimate'>>): Promise<DevRequest | null> {
  const req = await getRequest(host, id)
  if (!req) return null
  const next: DevRequest = { ...req, ...patch, updatedAt: new Date().toISOString() }
  await redis.hset(reqKey(host), { [id]: next })
  await redis.zadd(INDEX_KEY, { score: Date.now(), member: `${host}:${id}` })
  return next
}

// ── Comments ──────────────────────────────────────────────────────────────────

export async function addComment(host: string, id: string, author: 'client' | 'admin', text: string): Promise<DevRequest | null> {
  const req = await getRequest(host, id)
  if (!req) return null
  const comment: RequestComment = {
    id: randomBytes(6).toString('hex'),
    author,
    text: text.slice(0, 2000).trim(),
    createdAt: new Date().toISOString(),
  }
  const next: DevRequest = {
    ...req,
    comments: [...(req.comments ?? []), comment],
    updatedAt: new Date().toISOString(),
    ...(author === 'admin' && req.status === 'new' ? { status: 'in_progress' as RequestStatus } : {}),
  }
  await redis.hset(reqKey(host), { [id]: next })
  await redis.zadd(INDEX_KEY, { score: Date.now(), member: `${host}:${id}` })
  return next
}

export async function countNewRequests(): Promise<number> {
  const all = await listAllRequests({ status: 'new' })
  return all.length
}
