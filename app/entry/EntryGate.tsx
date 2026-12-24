'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'

type Tab = 'client' | 'admin'

export default function EntryGate() {
  const router = useRouter()
  const [checking, setChecking] = useState(true)
  const [tab, setTab] = useState<Tab>('client')

  // Client form state
  const [clientUrl, setClientUrl] = useState('')
  const [clientPass, setClientPass] = useState('')
  const [clientError, setClientError] = useState('')
  const [clientBusy, setClientBusy] = useState(false)

  // Admin form state
  const [adminUser, setAdminUser] = useState('')
  const [adminPass, setAdminPass] = useState('')
  const [adminError, setAdminError] = useState('')
  const [adminBusy, setAdminBusy] = useState(false)

  useEffect(() => {
    fetch('/api/auth/session').then(r => r.json()).then(({ type }) => {
      if (type === 'admin') router.replace('/')
      else if (type === 'client') router.replace('/portal')
      else setChecking(false)
    }).catch(() => setChecking(false))
  }, [router])

  async function submitClient(e: React.FormEvent) {
    e.preventDefault()
    setClientBusy(true); setClientError('')
    try {
      const r = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: clientUrl.trim(), password: clientPass }),
      })
      const data = await r.json()
      if (r.ok) router.push('/portal')
      else setClientError(r.status === 429 ? data.error : 'אתר לא מוכר או סיסמה שגויה')
    } catch { setClientError('שגיאת רשת — נסה שוב') }
    finally { setClientBusy(false) }
  }

  async function submitAdmin(e: React.FormEvent) {
    e.preventDefault()
    setAdminBusy(true); setAdminError('')
    const r = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: adminUser, password: adminPass }),
    })
    if (r.ok) router.push('/')
    else setAdminError((await r.json().catch(() => null))?.error ?? 'שם משתמש או סיסמה שגויים')
    setAdminBusy(false)
  }

  const inp = 'w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 text-sm transition-colors'

  if (checking) {
    return (
      <main className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-gray-600 text-sm">טוען…</div>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-gray-950 flex flex-col items-center justify-center p-6" dir="rtl">

      {/* Logo */}
      <div className="mb-8 text-center">
        <div className="text-5xl mb-3">🔍</div>
        <h1 className="text-3xl font-bold text-white tracking-tight">Site Monitor</h1>
        <p className="text-gray-400 mt-2 text-sm">מעקב כניסות חכם לאתרים שלך</p>
      </div>

      {/* Card */}
      <div className="w-full max-w-sm">

        {/* Tabs */}
        <div className="flex bg-gray-900 border border-gray-800 rounded-xl p-1 mb-4 gap-1">
          <button
            onClick={() => { setTab('client'); setClientError('') }}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all ${
              tab === 'client'
                ? 'bg-blue-700 text-white shadow'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            <span>🌐</span> פורטל לקוח
          </button>
          <button
            onClick={() => { setTab('admin'); setAdminError('') }}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all ${
              tab === 'admin'
                ? 'bg-purple-700 text-white shadow'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            <span>🔐</span> ממשק ניהול
          </button>
        </div>

        {/* Client form */}
        {tab === 'client' && (
          <form onSubmit={submitClient} className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
            <div>
              <label className="block text-xs text-gray-400 mb-1.5">כתובת האתר</label>
              <input
                type="text" value={clientUrl} onChange={e => setClientUrl(e.target.value)}
                placeholder="https://my-site.com" dir="ltr"
                className={inp} autoComplete="username" required
              />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1.5">סיסמה</label>
              <input
                type="password" value={clientPass} onChange={e => setClientPass(e.target.value)}
                placeholder="••••••" className={inp} autoComplete="current-password" required
              />
            </div>
            {clientError && (
              <p className="text-sm text-red-400 bg-red-950/40 border border-red-900 rounded-lg px-3 py-2">{clientError}</p>
            )}
            <button
              type="submit" disabled={clientBusy || !clientUrl.trim() || !clientPass}
              className="w-full bg-blue-700 hover:bg-blue-600 disabled:opacity-40 text-white font-medium py-3 rounded-lg text-sm transition-colors"
            >
              {clientBusy ? 'מתחבר…' : 'כניסה לפורטל'}
            </button>
          </form>
        )}

        {/* Admin form */}
        {tab === 'admin' && (
          <form onSubmit={submitAdmin} className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
            <div>
              <label className="block text-xs text-gray-400 mb-1.5">שם משתמש</label>
              <input
                type="text" value={adminUser} onChange={e => setAdminUser(e.target.value)}
                placeholder="admin" dir="ltr" autoComplete="username"
                className={inp} required
              />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1.5">סיסמה</label>
              <input
                type="password" value={adminPass} onChange={e => setAdminPass(e.target.value)}
                placeholder="••••••" className={inp} autoComplete="current-password" required
              />
            </div>
            {adminError && (
              <p className="text-sm text-red-400 bg-red-950/40 border border-red-900 rounded-lg px-3 py-2">{adminError}</p>
            )}
            <button
              type="submit" disabled={adminBusy || !adminUser || !adminPass}
              className="w-full bg-purple-700 hover:bg-purple-600 disabled:opacity-40 text-white font-medium py-3 rounded-lg text-sm transition-colors"
            >
              {adminBusy ? 'מתחבר…' : 'כניסה לניהול'}
            </button>
          </form>
        )}
      </div>

      <p className="mt-8 text-xs text-gray-700">Site Monitor · כל הזכויות שמורות</p>
    </main>
  )
}
