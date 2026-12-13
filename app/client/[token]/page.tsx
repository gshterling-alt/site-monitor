import type { Metadata } from 'next'
import ClientDashboard from './ClientDashboard'

export const metadata: Metadata = {
  title: 'דוח כניסות לאתר',
  robots: { index: false, follow: false },
}

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  return <ClientDashboard token={token} />
}
