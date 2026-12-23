import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  safelist: [
    'bg-yellow-900/50', 'border-yellow-700/50', 'text-yellow-300',
    'bg-yellow-950/40', 'border-yellow-800',
  ],
  theme: { extend: {} },
  plugins: [],
}
export default config
