'use client'

import { useCallback, useEffect, useState } from 'react'
import type { Client } from '@/lib/types'

export default function ClientsPanel() {
  const [clients, setClients] = useState<Client[]>([])
  const [sites, setSites] = useState<string[]>([])
  const [name, setName] = useState('')
  const [site, setSite] = useState('')
  const [price, setPrice] = useState('0.05')
  const [currency, setCurrency] = useState('₪')
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState('')

  const load = useCallback(async () => {
    const [c, s] = await Promise.all([fetch('/api/clients'), fetch('/api/sites')])
    if (c.ok) setClients((await c.json()).clients)
    if (s.ok) setSites((await s.json()).sites)
  }, [])

  useEffect(() => { load() }, [load])

  async function create(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim() || !site.trim()) return
    setBusy(true)
    await fetch('/api/clients', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, site, pricePerVisit: Number(price) || 0, currency }),
    })
    setName(''); setSite(''); setBusy(false)
    load()
  }

  async function updatePrice(c: Client) {
    const v = prompt(`מחיר לכניסה לא-אנושית עבור ${c.name} (${c.currency})`, String(c.pricePerVisit))
    if (v == null) return
    await fetch('/api/clients', {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: c.token, pricePerVisit: Number(v) || 0 }),
    })
    load()
  }

  async function remove(c: Client) {
    if (!confirm(`למחוק את הלקוח ${c.name}? הקישור שלו יפסיק לעבוד.`)) return
    await fetch(`/api/clients?token=${encodeURIComponent(c.token)}`, { method: 'DELETE' })
    load()
  }

  const linkOf = (c: Client) => `${location.origin}/client/${c.token}`

  function copy(c: Client) {
    navigator.clipboard.writeText(linkOf(c))
    setCopied(c.token)
    setTimeout(() => setCopied(''), 2000)
  }

  const input = 'bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500'

  return (
    <div className="space-y-4">
      <form onSubmit={create} className="bg-gray-900 rounded-xl border border-gray-800 p-5 space-y-3">
        <h3 className="font-medium text-sm">לקוח חדש — יצירת קישור אישי</h3>
        <div className="grid gap-2 md:grid-cols-[1fr_1.4fr_auto_auto_auto]">
          <input className={input} placeholder="שם הלקוח" value={name} onChange={e => setName(e.target.value)} />
          <input className={input} placeholder="https://client-site.com" dir="ltr" list="known-sites"
            value={site} onChange={e => setSite(e.target.value)} />
          <datalist id="known-sites">{sites.map(s => <option key={s} value={s} />)}</datalist>
          <input className={`${input} w-24`} type="number" min={0} step={0.01} dir="ltr" title="מחיר לכניסה לא-אנושית"
            value={price} onChange={e => setPrice(e.target.value)} />
          <select className={input} value={currency} onChange={e => setCurrency(e.target.value)}>
            {['₪', '$', '€'].map(c => <option key={c}>{c}</option>)}
          </select>
          <button disabled={busy || !name.trim() || !site.trim()}
            className="bg-blue-700 hover:bg-blue-600 disabled:opacity-40 text-white px-4 py-2 rounded-lg text-sm">צור קישור</button>
        </div>
        <p className="text-xs text-gray-500">המחיר הוא לכל כניסה לא-אנושית (בוט / כלי AI). הלקוח רואה רק את הנתונים של האתר שלו.</p>
      </form>

      <div className="bg-gray-900 rounded-xl border border-gray-800 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-gray-400 text-xs border-b border-gray-800">
              <th className="text-right px-4 py-2">לקוח</th>
              <th className="text-right px-4 py-2">אתר</th>
              <th className="text-right px-4 py-2">מחיר לכניסה</th>
              <th className="text-right px-4 py-2">קישור</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {clients.length === 0 && (
              <tr><td colSpan={5} className="text-center py-10 text-gray-500 text-xs">אין לקוחות עדיין</td></tr>
            )}
            {clients.map(c => (
              <tr key={c.token} className="border-b border-gray-800/40">
                <td className="px-4 py-2">{c.name}</td>
                <td className="px-4 py-2 text-xs text-gray-400" dir="ltr">{c.site}</td>
                <td className="px-4 py-2 text-xs">
                  <button onClick={() => updatePrice(c)} className="hover:underline">{c.currency}{c.pricePerVisit}</button>
                </td>
                <td className="px-4 py-2 text-xs space-x-2 space-x-reverse">
                  <button onClick={() => copy(c)} className="bg-gray-700 hover:bg-gray-600 px-2 py-1 rounded">{copied === c.token ? '✓ הועתק' : 'העתק קישור'}</button>
                  <a href={`/client/${c.token}`} target="_blank" rel="noreferrer" className="text-blue-400 hover:underline">פתח ↗</a>
                </td>
                <td className="px-4 py-2 text-left">
                  <button onClick={() => remove(c)} className="text-xs text-red-400 hover:text-red-300">מחק</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
