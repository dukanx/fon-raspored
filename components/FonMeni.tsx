'use client'

import { useState } from 'react'
import Popover, { POPOVER_STAVKA } from './Popover'
import { IconChevronDown, IconExternal } from './Ikone'

export const ESTUDENT = 'https://student.fon.bg.ac.rs/security/login.jsf'

const FON_STRANE = [
  { naziv: 'Raspored nastave', href: 'https://oas.fon.bg.ac.rs/raspored-nastave/' },
  { naziv: 'Raspored ispita', href: 'https://oas.fon.bg.ac.rs/raspored-ispita/' },
  { naziv: 'Raspored kolokvijuma', href: 'https://oas.fon.bg.ac.rs/raspored-kolokvijuma/' },
  { naziv: 'eStudent', href: ESTUDENT },
]

// Dugme "FON" u zaglavlju. Isti meni na Rasporedu i Rokovima, da dugme na oba
// taba radi isto; strelica nadole kaže da otvara meni, a ne stranu.
export default function FonMeni() {
  const [otvoren, setOtvoren] = useState(false)
  return (
    <div className="relative">
      <button
        onClick={() => setOtvoren(o => !o)}
        aria-expanded={otvoren}
        aria-label="FON strane"
        className="inline-flex items-center gap-1 rounded-full border border-[#024c7d]/20 dark:border-[#60c3ad]/25
                   bg-[#024c7d]/10 dark:bg-[#60c3ad]/10 py-2 pr-2.5 pl-3 text-xs font-semibold backdrop-blur-2xl
                   text-[#024c7d] dark:text-[#60c3ad] hover:bg-[#024c7d]/15 dark:hover:bg-[#60c3ad]/15 transition-colors"
      >
        FON
        <IconChevronDown className={`h-4 w-4 transition-transform duration-200 ${otvoren ? 'rotate-180' : ''}`} />
      </button>
      <Popover open={otvoren} onClose={() => setOtvoren(false)}>
        {FON_STRANE.map(f => (
          <a
            key={f.href}
            href={f.href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOtvoren(false)}
            className={POPOVER_STAVKA}
          >
            {f.naziv}
            <IconExternal className="h-3.5 w-3.5 opacity-40" />
          </a>
        ))}
      </Popover>
    </div>
  )
}
