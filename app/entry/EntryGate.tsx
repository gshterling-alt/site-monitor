'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

export default function EntryGate() {
  const router = useRouter()
  const [checking, setChecking] = useState(true)

  useEffect(() => {
    fetch('/api/auth/session').then(r => r.json()).then(({ type }) => {
      if (type === 'admin')  router.replace('/')
      else if (type === 'client') router.replace('/portal')
      else setChecking(false)
    }).catch(() => setChecking(false))
  }, [router])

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
      <div className="mb-10 text-center">
        <div className="text-5xl mb-3">🔍</div>
        <h1 className="text-3xl font-bold text-white tracking-tight">Site Monitor</h1>
        <p className="text-gray-400 mt-2 text-sm">מעקב כניסות חכם לאתרים שלך</p>
      </div>

      {/* Cards */}
      <div className="w-full max-w-sm space-y-4">
        <Link href="/login"
          className="flex items-center gap-4 w-full bg-gray-900 hover:bg-gray-800 border border-gray-800 hover:border-blue-800 rounded-2xl p-5 transition-all group">
          <div className="text-3xl shrink-0">🌐</div>
          <div>
            <div className="text-white font-semibold text-base group-hover:text-blue-400 transition-colors">פורטל לקוח</div>
            <div className="text-gray-400 text-xs mt-0.5">כניסה לפי כתובת האתר שלך</div>
          </div>
          <div className="mr-auto text-gray-600 group-hover:text-blue-400 transition-colors text-lg">←</div>
        </Link>

        <Link href="/admin/login"
          className="flex items-center gap-4 w-full bg-gray-900 hover:bg-gray-800 border border-gray-800 hover:border-purple-800 rounded-2xl p-5 transition-all group">
          <div className="text-3xl shrink-0">🔐</div>
          <div>
            <div className="text-white font-semibold text-base group-hover:text-purple-400 transition-colors">ממשק ניהול</div>
            <div className="text-gray-400 text-xs mt-0.5">גישת מנהל מערכת</div>
          </div>
          <div className="mr-auto text-gray-600 group-hover:text-purple-400 transition-colors text-lg">←</div>
        </Link>
      </div>

      <p className="mt-10 text-xs text-gray-700">Site Monitor · כל הזכויות שמורות</p>
    </main>
  )
}
