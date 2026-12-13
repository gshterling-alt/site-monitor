import { Metadata } from 'next'
import EntryGate from './EntryGate'

export const metadata: Metadata = {
  title: 'Site Monitor',
  robots: 'noindex',
}

export default function EntryPage() {
  return <EntryGate />
}
