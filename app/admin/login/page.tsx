import { Metadata } from 'next'
import AdminLoginForm from './AdminLoginForm'

export const metadata: Metadata = {
  title: 'כניסת מנהל — Site Monitor',
  robots: 'noindex',
}

export default function AdminLoginPage() {
  return (
    <main className="min-h-screen bg-gray-950 flex items-center justify-center p-4" dir="rtl">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="text-3xl mb-2">🔐</div>
          <h1 className="text-xl font-bold text-white">Site Monitor</h1>
          <p className="text-sm text-gray-400 mt-1">ממשק ניהול</p>
        </div>
        <AdminLoginForm />
      </div>
    </main>
  )
}
