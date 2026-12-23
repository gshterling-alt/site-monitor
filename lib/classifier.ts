import type { BotCategory, VisitType, DetectionLayer, DetectionMethod } from './types'

export type { BotCategory }

interface BotPattern {
  pattern: RegExp
  name: string
  category: BotCategory
  layer: 1 | 2  // 1 = robots.txt (search crawlers), 2 = UA pattern (AI / social / SEO)
}

const BOT_PATTERNS: BotPattern[] = [
  // AI — Layer 2
  { pattern: /GPTBot/i,              name: 'GPTBot (OpenAI)',      category: 'ai',     layer: 2 },
  { pattern: /ChatGPT-User/i,        name: 'ChatGPT',             category: 'ai',     layer: 2 },
  { pattern: /OAI-SearchBot/i,       name: 'OpenAI SearchBot',    category: 'ai',     layer: 2 },
  { pattern: /ClaudeBot/i,           name: 'ClaudeBot',           category: 'ai',     layer: 2 },
  { pattern: /Claude-User/i,         name: 'Claude Code',         category: 'ai',     layer: 2 },
  { pattern: /anthropic-ai/i,        name: 'Anthropic',           category: 'ai',     layer: 2 },
  { pattern: /Google-Extended/i,     name: 'Google Gemini',       category: 'ai',     layer: 2 },
  { pattern: /PerplexityBot/i,       name: 'Perplexity',          category: 'ai',     layer: 2 },
  { pattern: /Perplexity/i,          name: 'Perplexity',          category: 'ai',     layer: 2 },
  { pattern: /cohere-ai/i,           name: 'Cohere',              category: 'ai',     layer: 2 },
  { pattern: /Meta-ExternalAgent/i,  name: 'Meta AI',             category: 'ai',     layer: 2 },
  { pattern: /Amazonbot/i,           name: 'Amazon',              category: 'ai',     layer: 2 },
  { pattern: /YouBot/i,              name: 'You.com',             category: 'ai',     layer: 2 },
  { pattern: /Bytespider/i,          name: 'ByteDance',           category: 'ai',     layer: 2 },
  { pattern: /Copilot/i,             name: 'Microsoft Copilot',   category: 'ai',     layer: 2 },
  { pattern: /Grok|xAI-Grok/i,      name: 'xAI Grok',            category: 'ai',     layer: 2 },
  { pattern: /Diffbot/i,             name: 'Diffbot',             category: 'ai',     layer: 2 },
  // Search — Layer 1 (should respect robots.txt)
  { pattern: /Googlebot/i,           name: 'Googlebot',           category: 'search', layer: 1 },
  { pattern: /bingbot/i,             name: 'Bingbot (Microsoft)', category: 'search', layer: 1 },
  { pattern: /msnbot/i,              name: 'MSNBot (Microsoft)',  category: 'search', layer: 1 },
  { pattern: /Baiduspider/i,         name: 'Baidu',               category: 'search', layer: 1 },
  { pattern: /YandexBot/i,           name: 'Yandex',              category: 'search', layer: 1 },
  { pattern: /DuckDuckBot/i,         name: 'DuckDuckGo',          category: 'search', layer: 1 },
  { pattern: /Slurp/i,               name: 'Yahoo Slurp',         category: 'search', layer: 1 },
  { pattern: /Applebot/i,            name: 'Applebot',            category: 'search', layer: 1 },
  { pattern: /PetalBot/i,            name: 'Huawei PetalBot',     category: 'search', layer: 1 },
  // Social — Layer 2
  { pattern: /facebookexternalhit/i, name: 'Facebook',            category: 'social', layer: 2 },
  { pattern: /Twitterbot/i,          name: 'Twitter',             category: 'social', layer: 2 },
  { pattern: /LinkedInBot/i,         name: 'LinkedIn',            category: 'social', layer: 2 },
  { pattern: /WhatsApp/i,            name: 'WhatsApp',            category: 'social', layer: 2 },
  { pattern: /TelegramBot/i,         name: 'Telegram',            category: 'social', layer: 2 },
  { pattern: /Slackbot/i,            name: 'Slack',               category: 'social', layer: 2 },
  { pattern: /Discordbot/i,          name: 'Discord',             category: 'social', layer: 2 },
  // SEO — Layer 2
  { pattern: /AhrefsBot/i,           name: 'Ahrefs',              category: 'seo',    layer: 2 },
  { pattern: /SemrushBot/i,          name: 'Semrush',             category: 'seo',    layer: 2 },
  { pattern: /DotBot/i,              name: 'Moz DotBot',          category: 'seo',    layer: 2 },
  { pattern: /MJ12bot/i,             name: 'Majestic',            category: 'seo',    layer: 2 },
  { pattern: /DataForSeoBot/i,       name: 'DataForSeo',          category: 'seo',    layer: 2 },
]

// Generic bot indicators — Layer 2, catch-all for unlisted bots
const GENERIC_BOT = /bot|crawler|spider|crawl|scraper|headless|python-requests|curl\/|wget\/|go-http-client|axios\/|node-fetch|java\/|libwww|httpclient|scrapy|phantomjs|puppeteer|playwright|selenium/i

function genericBotName(ua: string): string {
  const word = ua.match(/([A-Za-z][A-Za-z0-9._-]*bot[A-Za-z0-9._-]*)/i)?.[1]
  if (word) return word
  if (/python-requests/i.test(ua)) return 'python-requests'
  if (/curl\//i.test(ua)) return 'curl'
  if (/wget\//i.test(ua)) return 'wget'
  if (/go-http-client/i.test(ua)) return 'go-http-client'
  if (/axios\//i.test(ua)) return 'axios'
  if (/scrapy/i.test(ua)) return 'Scrapy'
  if (/puppeteer|playwright|selenium|headless/i.test(ua)) return 'Headless Browser'
  return 'בוט לא מזוהה'
}

export function classifyVisit(userAgent: string): {
  type: VisitType
  botName?: string
  botCategory?: BotCategory
  detectionLayer?: DetectionLayer
  detectionMethod?: DetectionMethod
} {
  for (const { pattern, name, category, layer } of BOT_PATTERNS) {
    if (pattern.test(userAgent)) {
      return {
        type: 'ai_bot',
        botName: name,
        botCategory: category,
        detectionLayer: layer,
        detectionMethod: layer === 1 ? 'robots_txt' : 'ua_pattern',
      }
    }
  }
  if (GENERIC_BOT.test(userAgent)) {
    return {
      type: 'ai_bot',
      botName: genericBotName(userAgent),
      botCategory: 'other',
      detectionLayer: 2,
      detectionMethod: 'ua_pattern',
    }
  }
  return { type: 'human' }
}

export function categoryLabel(cat: BotCategory): string {
  return { ai: 'כלי AI', search: 'מנועי חיפוש', social: 'רשתות חברתיות', seo: 'כלי SEO', other: 'אחר' }[cat]
}

export const CATEGORY_COLORS: Record<BotCategory, string> = {
  ai:     '#e76624',
  search: '#00a888',
  social: '#e24d8b',
  seo:    '#9887ef',
  other:  '#d28e05',
}
