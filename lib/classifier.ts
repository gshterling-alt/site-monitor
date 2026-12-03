import type { VisitType } from './types'

const AI_BOT_PATTERNS: { pattern: RegExp; name: string }[] = [
  { pattern: /GPTBot/i,           name: 'GPTBot (OpenAI)' },
  { pattern: /ChatGPT-User/i,     name: 'ChatGPT' },
  { pattern: /ClaudeBot/i,        name: 'ClaudeBot (Anthropic)' },
  { pattern: /anthropic-ai/i,     name: 'Anthropic' },
  { pattern: /Google-Extended/i,  name: 'Google Gemini' },
  { pattern: /Googlebot/i,        name: 'Googlebot' },
  { pattern: /bingbot/i,          name: 'Bingbot' },
  { pattern: /Baiduspider/i,      name: 'Baidu' },
  { pattern: /YandexBot/i,        name: 'Yandex' },
  { pattern: /DuckDuckBot/i,      name: 'DuckDuckGo' },
  { pattern: /Slurp/i,            name: 'Yahoo Slurp' },
  { pattern: /facebookexternalhit/i, name: 'Facebook' },
  { pattern: /Twitterbot/i,       name: 'Twitter' },
  { pattern: /LinkedInBot/i,      name: 'LinkedIn' },
  { pattern: /Applebot/i,         name: 'Applebot' },
  { pattern: /AhrefsBot/i,        name: 'Ahrefs' },
  { pattern: /SemrushBot/i,       name: 'Semrush' },
  { pattern: /DotBot/i,           name: 'Moz DotBot' },
  { pattern: /MJ12bot/i,          name: 'Majestic' },
  { pattern: /PerplexityBot/i,    name: 'Perplexity' },
  { pattern: /cohere-ai/i,        name: 'Cohere' },
  { pattern: /Meta-ExternalAgent/i, name: 'Meta AI' },
  { pattern: /Amazonbot/i,        name: 'Amazon' },
  { pattern: /PetalBot/i,         name: 'Huawei PetalBot' },
  { pattern: /DataForSeoBot/i,    name: 'DataForSeo' },
]

export function classifyVisit(userAgent: string): { type: VisitType; botName?: string } {
  for (const { pattern, name } of AI_BOT_PATTERNS) {
    if (pattern.test(userAgent)) {
      return { type: 'ai_bot', botName: name }
    }
  }
  return { type: 'human' }
}
