import { Redis } from '@upstash/redis'

const redis = Redis.fromEnv()
const REDIS_KEY = 'sm:ip_ranges'
const TTL = 7 * 24 * 60 * 60 // 7 days in seconds — refreshed daily, survives a few missed runs

// ── CIDR matching (IPv4 only) ─────────────────────────────────────────────────

function ipToNum(ip: string): number {
  const p = ip.split('.')
  if (p.length !== 4) return -1
  return p.reduce((a, b) => (a * 256) + parseInt(b, 10), 0) >>> 0
}

export function ipInCIDR(ip: string, cidr: string): boolean {
  if (!cidr.includes('/')) return ip === cidr
  const [net, bitsStr] = cidr.split('/')
  const bits = parseInt(bitsStr, 10)
  if (bits === 0) return true
  const mask = (~0 << (32 - bits)) >>> 0
  const ipNum  = ipToNum(ip)
  const netNum = ipToNum(net)
  if (ipNum < 0 || netNum < 0) return false
  return (ipNum & mask) === (netNum & mask)
}

// ── Storage ───────────────────────────────────────────────────────────────────

export interface IPRangeEntry { company: string; cidrs: string[] }

export async function getIPRanges(): Promise<IPRangeEntry[]> {
  const data = await redis.get<IPRangeEntry[]>(REDIS_KEY)
  return data ?? []
}

export async function checkVisitorIP(ip: string): Promise<string | null> {
  if (!ip || ip === '0.0.0.0' || ip.includes(':')) return null // skip IPv6 for now
  const ranges = await getIPRanges()
  for (const { company, cidrs } of ranges) {
    if (cidrs.some(c => ipInCIDR(ip, c))) return company
  }
  return null
}

// ── Fetch helpers ─────────────────────────────────────────────────────────────

// Googlebot fallback CIDRs — used if gstatic fetch fails from Vercel
const GOOGLE_FALLBACK = [
  '66.249.64.0/19',  // main Googlebot IPv4 supernet
  '66.249.84.0/22',
  '66.249.88.0/21',
  '66.249.92.0/22',
]

async function fetchGoogleJSON(url: string): Promise<string[]> {
  try {
    const r = await fetch(url, {
      headers: { 'User-Agent': 'site-monitor/1.0 (ip-range-fetcher)' },
      signal: AbortSignal.timeout(10_000),
      next: { revalidate: 0 },
    })
    if (!r.ok) return []
    const json = await r.json() as { prefixes: { ipv4Prefix?: string }[] }
    return json.prefixes.flatMap(p => p.ipv4Prefix ? [p.ipv4Prefix] : [])
  } catch { return [] }
}

async function fetchGooglebot(): Promise<string[]> {
  const cidrs = await fetchGoogleJSON('https://www.gstatic.com/ipranges/googlebot.json')
  return cidrs.length ? cidrs : GOOGLE_FALLBACK
}

async function fetchGoogleCloud(): Promise<string[]> {
  return fetchGoogleJSON('https://www.gstatic.com/ipranges/cloud.json')
}

// Published by OpenAI: https://openai.com/gptbot-ranges.txt
async function fetchOpenAI(): Promise<string[]> {
  try {
    const r = await fetch('https://openai.com/gptbot-ranges.txt', {
      signal: AbortSignal.timeout(10_000),
      next: { revalidate: 0 },
    })
    if (!r.ok) return []
    const text = await r.text()
    return text.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'))
  } catch { return [] }
}

// Anthropic: registered IP block per ARIN (AS396982 / Anthropic PBC)
const ANTHROPIC_RANGES = [
  '160.79.104.0/23',
]

// ── Refresh all sources ───────────────────────────────────────────────────────

export async function refreshIPRanges(): Promise<Record<string, number>> {
  const [googlebotCIDRs, cloudCIDRs, openaiCIDRs] = await Promise.all([
    fetchGooglebot(), fetchGoogleCloud(), fetchOpenAI(),
  ])

  const entries: IPRangeEntry[] = []
  if (googlebotCIDRs.length) entries.push({ company: 'Googlebot',    cidrs: googlebotCIDRs })
  if (cloudCIDRs.length)     entries.push({ company: 'Google Cloud', cidrs: cloudCIDRs })
  if (openaiCIDRs.length)    entries.push({ company: 'OpenAI',       cidrs: openaiCIDRs })
  entries.push({ company: 'Anthropic', cidrs: ANTHROPIC_RANGES })

  await redis.set(REDIS_KEY, entries, { ex: TTL })

  return {
    googlebot:    googlebotCIDRs.length,
    googleCloud:  cloudCIDRs.length,
    openai:       openaiCIDRs.length,
    anthropic:    ANTHROPIC_RANGES.length,
  }
}
