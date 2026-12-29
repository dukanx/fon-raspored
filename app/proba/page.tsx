'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { motion } from 'motion/react'
import StakleniPrekidac from '@/components/StakleniPrekidac'
import { IconList, IconWeek } from '@/components/Ikone'
import { postaviTemu } from '@/lib/theme'

// Probna strana: sadašnji prekidač i stakleni, jedan ispod drugog.
// ?t=dark tamna tema, ?sporo=8 koliko puta sporije ide pokret.

const PRIKAZI = [
  { v: 'list', label: 'Lista', Icon: IconList },
  { v: 'grid', label: 'Sedmica', Icon: IconWeek },
] as const
type Prikaz = (typeof PRIKAZI)[number]['v']

function Sadasnji({ view, onIzbor }: { view: Prikaz; onIzbor: (v: Prikaz) => void }) {
  return (
    <div className="liquid-glass inline-flex rounded-full p-1">
      {PRIKAZI.map(({ v, label, Icon }) => (
        <button
          key={v}
          onClick={() => onIzbor(v)}
          className={`no-hover-lift relative inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors
            ${view === v
              ? 'text-[#024c7d] dark:text-[#60c3ad]'
              : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'}`}
        >
          {view === v && (
            <motion.span
              layoutId="proba-sadasnji"
              transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              className="absolute inset-0 rounded-full bg-white shadow-sm dark:bg-gray-700"
            />
          )}
          <Icon className="relative h-4 w-4" />
          <span className="relative">{label}</span>
        </button>
      ))}
    </div>
  )
}

export default function Proba() {
  const router = useRouter()
  const [sadasnji, setSadasnji] = useState<Prikaz>('list')
  const [novi, setNovi] = useState<Prikaz>('list')
  const [sporo, setSporo] = useState(1)

  useEffect(() => {
    const q = new URLSearchParams(location.search)
    postaviTemu(q.get('t') === 'dark' ? 'dark' : 'light')
    const s = Number(q.get('sporo'))
    // eslint-disable-next-line react-hooks/set-state-in-effect -- adresa se čita tek u pregledaču
    if (s >= 1) setSporo(s)
    sessionStorage.setItem('proba_sporo', String(s || 1))
  }, [])

  // Pravi Raspored sa ovim prekidačem; grupa za primer ako nijedna nije izabrana.
  function otvoriRaspored() {
    if (!localStorage.getItem('fon_saved_group')) {
      const licno = { group: 'C1', year: '3', program: 'Informacioni sistemi i tehnologije', lastName: 'Petrović', semester: 'Zimski 2026/27' }
      for (const [k, v] of Object.entries(licno)) {
        sessionStorage.setItem('fon_' + k, v)
        localStorage.setItem('fon_saved_' + k, v)
      }
      for (const k of ['notif_intro_seen', 'tutorial_seen', 'uvod_viden', 'app_tour_seen', 'prev_subjects_intro_seen', 'kalendar_intro_seen', 'moji_termini_intro_seen']) localStorage.setItem('fon_' + k, '1')
    }
    router.push('/raspored')
  }

  const dugme = 'rounded-full px-4 py-2 text-sm font-medium bg-[#024c7d]/10 text-[#024c7d] dark:bg-[#60c3ad]/15 dark:text-[#60c3ad]'
  return (
    <main className="mx-auto w-full max-w-md px-5 py-10">
      <h1 className="text-2xl font-semibold">Stakleni prekidač</h1>
      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Dodirni drugo dugme, ili uhvati pilulu i prevuci je. Donji meni i Rokovi su iza dugmeta „Probaj u Rasporedu“.</p>

      <h2 className="mb-2 mt-10 text-sm text-gray-500 dark:text-gray-400">Sadašnji</h2>
      <Sadasnji view={sadasnji} onIzbor={setSadasnji} />

      <h2 className="mb-2 mt-8 text-sm text-gray-500 dark:text-gray-400">Novi</h2>
      <StakleniPrekidac naziv="Prikaz" opcije={PRIKAZI} vrednost={novi} onIzbor={setNovi} usporenje={sporo} />

      <div className="mt-12 flex flex-wrap gap-2">
        <button className={dugme} onClick={() => postaviTemu(document.documentElement.classList.contains('dark') ? 'light' : 'dark')}>Promeni temu</button>
        <button className={dugme} onClick={() => setSporo(s => (s > 1 ? 1 : 8))}>{sporo > 1 ? 'Prava brzina' : 'Uspori pokret'}</button>
        <button className={dugme} onClick={otvoriRaspored}>Probaj u Rasporedu</button>
      </div>
    </main>
  )
}
