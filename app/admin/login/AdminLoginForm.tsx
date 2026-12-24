'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function AdminLoginForm() {
  const router = useRouter()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const inp = 'w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 text-sm'

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setError('')
    const r = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    })
    if (r.ok) router.push('/')
    else setError((await r.json().catch(() => null))?.error ?? 'שם משתמש או סיסמה שגויים')
    setBusy(false)
  }

  return (
    <form onSubmit={submit} className="bg-gray-900 rounded-2xl border border-gray-800 p-6 space-y-4">
      <div>
        <label className="block text-xs text-gray-400 mb-1.5">שם משתמש</label>
        <input
          type="text" value={username} onChange={e => setUsername(e.target.value)}
          placeholder="admin" dir="ltr" autoComplete="username"
          className={inp}
        />
      </div>
      <div>
        <label className="block text-xs text-gray-400 mb-1.5">סיסמה</label>
        <input
          type="password" value={password} onChange={e => setPassword(e.target.value)}
          placeholder="••••••" autoComplete="current-password"
          className={inp}
        />
      </div>
      {error && <p className="text-sm text-red-400">{error}</p>}
      <button type="submit" disabled={busy || !username || !password}
        className="w-full bg-blue-700 hover:bg-blue-600 disabled:opacity-40 text-white font-medium py-3 rounded-lg text-sm">
        {busy ? 'מתחבר…' : 'כניסה'}
      </button>
    </form>
  )
}
