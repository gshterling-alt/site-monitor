import { Metadata } from 'next'
import PortalDashboard from './PortalDashboard'

export const metadata: Metadata = {
  title: 'פורטל — Site Monitor',
  robots: 'noindex',
}

export default function PortalPage() {
  return <PortalDashboard />
}
