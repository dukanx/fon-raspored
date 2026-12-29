import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Proba: stakleni prekidač', robots: { index: false } }

export default function ProbaLayout({ children }: { children: React.ReactNode }) {
  return children
}
