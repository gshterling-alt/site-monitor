import type { BotCategory, VisitType } from './types'

export type { BotCategory }

interface BotPattern {
  pattern: RegExp
  name: string
  category: BotCategory
}

const BOT_PATTERNS: BotPattern[] = [
  // AI
  { pattern: /GPTBot/i,              name: 'GPTBot (OpenAI)',      category: 'ai' },
  { pattern: /ChatGPT-User/i,        name: 'ChatGPT',             category: 'ai' },
  { pattern: /OAI-SearchBot/i,       name: 'OpenAI SearchBot',    category: 'ai' },
  { pattern: /ClaudeBot/i,           name: 'ClaudeBot',           category: 'ai' },
  { pattern: /Claude-User/i,         name: 'Claude Code',         category: 'ai' },
  { pattern: /anthropic-ai/i,        name: 'Anthropic',           category: 'ai' },
  { pattern: /Google-Extended/i,     name: 'Google Gemini',       category: 'ai' },
  { pattern: /PerplexityBot/i,       name: 'Perplexity',          category: 'ai' },
  { pattern: /Perplexity/i,          name: 'Perplexity',          category: 'ai' },
  { pattern: /cohere-ai/i,           name: 'Cohere',              category: 'ai' },
  { pattern: /Meta-ExternalAgent/i,  name: 'Meta AI',             category: 'ai' },
  { pattern: /Amazonbot/i,           name: 'Amazon',              category: 'ai' },
  { pattern: /YouBot/i,              name: 'You.com',             category: 'ai' },
  { pattern: /Bytespider/i,          name: 'ByteDance',           category: 'ai' },
  { pattern: /Copilot/i,             name: 'Microsoft Copilot',   category: 'ai' },
  { pattern: /Grok|xAI-Grok/i,      name: 'xAI Grok',            category: 'ai' },
  { pattern: /Diffbot/i,             name: 'Diffbot',             category: 'ai' },
  // Search
  { pattern: /Googlebot/i,           name: 'Googlebot',           category: 'search' },
  { pattern: /bingbot/i,             name: 'Bingbot (Microsoft)', category: 'search' },
  { pattern: /msnbot/i,              name: 'MSNBot (Microsoft)',  category: 'search' },
  { pattern: /Baiduspider/i,         name: 'Baidu',               category: 'search' },
  { pattern: /YandexBot/i,           name: 'Yandex',              category: 'search' },
  { pattern: /DuckDuckBot/i,         name: 'DuckDuckGo',          category: 'search' },
  { pattern: /Slurp/i,               name: 'Yahoo Slurp',         category: 'search' },
  { pattern: /Applebot/i,            name: 'Applebot',            category: 'search' },
  { pattern: /PetalBot/i,            name: 'Huawei PetalBot',     category: 'search' },
  // Social
  { pattern: /facebookexternalhit/i, name: 'Facebook',            category: 'social' },
  { pattern: /Twitterbot/i,          name: 'Twitter',             category: 'social' },
  { pattern: /LinkedInBot/i,         name: 'LinkedIn',            category: 'social' },
  { pattern: /WhatsApp/i,            name: 'WhatsApp',            category: 'social' },
  { pattern: /TelegramBot/i,         name: 'Telegram',            category: 'social' },
  { pattern: /Slackbot/i,            name: 'Slack',               category: 'social' },
  { pattern: /Discordbot/i,          name: 'Discord',             category: 'social' },
  // SEO
  { pattern: /AhrefsBot/i,           name: 'Ahrefs',              category: 'seo' },
  { pattern: /SemrushBot/i,          name: 'Semrush',             category: 'seo' },
  { pattern: /DotBot/i,              name: 'Moz DotBot',          category: 'seo' },
  { pattern: /MJ12bot/i,             name: 'Majestic',            category: 'seo' },
  { pattern: /DataForSeoBot/i,       name: 'DataForSeo',          category: 'seo' },
]

// Generic bot indicators — catch-all for unlisted bots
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

export function classifyVisit(userAgent: string): { type: VisitType; botName?: string; botCategory?: BotCategory } {
  for (const { pattern, name, category } of BOT_PATTERNS) {
    if (pattern.test(userAgent)) {
      return { type: 'ai_bot', botName: name, botCategory: category }
    }
  }
  if (GENERIC_BOT.test(userAgent)) {
    return { type: 'ai_bot', botName: genericBotName(userAgent), botCategory: 'other' }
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
