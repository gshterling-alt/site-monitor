'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function LoginForm() {
  const router = useRouter()
  const [url, setUrl] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!url.trim() || !password) return
    setBusy(true)
    setError('')
    try {
      const r = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: url.trim(), password }),
      })
      const data = await r.json()
      if (r.ok) {
        router.push('/portal')
      } else {
        setError(r.status === 429 ? data.error : 'אתר לא מוכר או סיסמה שגויה')
      }
    } catch {
      setError('שגיאת רשת — נסה שוב')
    } finally {
      setBusy(false)
    }
  }

  const inp = 'w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 text-sm'

  return (
    <form onSubmit={submit} className="bg-gray-900 rounded-2xl border border-gray-800 p-6 space-y-4">
      <div>
        <label className="block text-xs text-gray-400 mb-1.5">כתובת האתר</label>
        <input
          type="text" value={url} onChange={e => setUrl(e.target.value)}
          placeholder="https://my-site.com" dir="ltr"
          className={inp} autoComplete="username" required
        />
      </div>
      <div>
        <label className="block text-xs text-gray-400 mb-1.5">סיסמה</label>
        <input
          type="password" value={password} onChange={e => setPassword(e.target.value)}
          placeholder="••••••" className={inp} autoComplete="current-password" required
        />
      </div>
      {error && (
        <p className="text-sm text-red-400 bg-red-950/40 border border-red-900 rounded-lg px-3 py-2">{error}</p>
      )}
      <button
        type="submit" disabled={busy || !url.trim() || !password}
        className="w-full bg-blue-700 hover:bg-blue-600 disabled:opacity-40 text-white font-medium py-3 rounded-lg text-sm transition-colors"
      >
        {busy ? 'מתחבר…' : 'כניסה'}
      </button>
    </form>
  )
}
