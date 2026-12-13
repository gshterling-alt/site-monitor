import { Redis } from '@upstash/redis'
import { randomBytes } from 'crypto'
import { readFileSync } from 'fs'

// Load .env.local
const env = readFileSync('.env.production', 'utf8')
for (const line of env.split('\n')) {
  const m = line.match(/^([^#=]+)=(.*)$/)
  if (m) process.env[m[1].trim()] = m[2].trim()
}

const redis = Redis.fromEnv()
const KEY = 'sm:clients'

const sites = [
  { name: 'Alias Game',              site: 'alias-game-alpha.vercel.app' },
  { name: 'Customer Route Planner',  site: 'customer-route-planner.vercel.app' },
  { name: 'Dog Park App',            site: 'dog-park-app-iota.vercel.app' },
  { name: 'Pension Tracker',         site: 'pension-tracker-delta.vercel.app' },
  { name: 'Weddingz',                site: 'weddingz-ten.vercel.app' },
  { name: 'Trip Planner',            site: 'trip-planner-coral-five.vercel.app' },
  { name: 'Site Monitor',            site: 'site-monitor-gules.vercel.app' },
]

// Check existing clients to avoid duplicates
const existing = await redis.hgetall(KEY) ?? {}
const existingSites = new Set(Object.values(existing).map(c => c.site))

let created = 0
for (const { name, site } of sites) {
  if (existingSites.has(site)) {
    console.log(`⏭  ${site} — already exists`)
    continue
  }
  const client = {
    token: randomBytes(16).toString('base64url'),
    name,
    site,
    pricePerVisit: 0,
    currency: '₪',
    createdAt: new Date().toISOString(),
  }
  await redis.hset(KEY, { [client.token]: client })
  console.log(`✅ ${site} — created (token: ${client.token.slice(0, 8)}…)`)
  created++
}

console.log(`\nסיום — נוצרו ${created} לקוחות חדשים`)

