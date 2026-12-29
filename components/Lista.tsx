'use client'

import type { ReactNode } from 'react'
import Expand from './Expand'
import { IconChevronDown, type IconProps } from './Ikone'

type Ikona = (p: IconProps) => React.JSX.Element

// Delovi za listu kao u podešavanjima telefona: naslov, pa jedan stakleni okvir
// sa redovima odvojenim tankom crtom.

export function Sekcija({ naslov, children, className = '', style }: {
  naslov?: string
  children: ReactNode
  className?: string
  style?: React.CSSProperties
}) {
  return (
    <section className={className} style={style}>
      {naslov && <h2 className="mb-2 px-1 text-sm font-medium text-gray-500 dark:text-gray-400">{naslov}</h2>}
      <div className="liquid-glass divide-y divide-[#024c7d]/10 overflow-hidden rounded-2xl dark:divide-white/10">
        {children}
      </div>
    </section>
  )
}

const RED = 'flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left font-normal'
const STRELICA = 'h-4 w-4 shrink-0 text-gray-400 dark:text-gray-500'

function Sadrzaj({ ikona: Ikona, naslov, opis }: { ikona: Ikona; naslov: string; opis?: string }) {
  return (
    <>
      <Ikona className="h-[18px] w-[18px] shrink-0 text-[#024c7d] dark:text-[#60c3ad]" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm text-gray-800 dark:text-gray-100">{naslov}</span>
        {opis && <span className="block text-xs text-gray-500 dark:text-gray-400">{opis}</span>}
      </span>
    </>
  )
}

// Red koji vodi negde ili nešto otvara.
export function Red({ onClick, ...sadrzaj }: { ikona: Ikona; naslov: string; opis?: string; onClick?: () => void }) {
  return (
    <button type="button" onClick={onClick} className={`no-hover-lift ${RED}`}>
      <Sadrzaj {...sadrzaj} />
      <IconChevronDown className={`${STRELICA} -rotate-90`} />
    </button>
  )
}

// Red sa kontrolom desno (npr. prekidač teme).
export function RedSaKontrolom({ children, ...sadrzaj }: { ikona: Ikona; naslov: string; opis?: string; children: ReactNode }) {
  return (
    <div className={RED}>
      <Sadrzaj {...sadrzaj} />
      {children}
    </div>
  )
}

// Red koji se na tap raširi; `broj` je koliko stavki ima unutra.
export function RedSklopiv({ open, onToggle, broj, children, ...sadrzaj }: {
  ikona: Ikona
  naslov: string
  opis?: string
  broj?: number
  open: boolean
  onToggle: () => void
  children: ReactNode
}) {
  return (
    <div>
      <button type="button" onClick={onToggle} aria-expanded={open} className={`no-hover-lift ${RED}`}>
        <Sadrzaj {...sadrzaj} />
        {broj !== undefined && <span className="text-sm text-gray-500 tabular-nums dark:text-gray-400">{broj}</span>}
        <IconChevronDown className={`${STRELICA} transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
      </button>
      <Expand open={open}>{children}</Expand>
    </div>
  )
}

// Omotač za stavke u raširenom redu: poravnate su sa nazivom reda, ne sa ikonicom.
export const STAVKE = 'ml-[46px] mr-4 border-t border-[#024c7d]/10 pb-1.5 dark:border-white/10'

// Jedna stavka (termin ili događaj) sa svojim dugmićima desno.
export function Stavka({ naslov, opis, children }: { naslov: string; opis: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-1 py-1.5">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm text-gray-900 dark:text-gray-100">{naslov}</p>
        <p className="text-xs text-gray-500 dark:text-gray-400">{opis}</p>
      </div>
      {children}
    </div>
  )
}

export function StavkaDugme({ onClick, naziv, label, opasno = false }: {
  onClick: () => void
  naziv: string
  label: string
  opasno?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`no-hover-lift -mr-2 flex h-10 shrink-0 items-center px-2 text-sm font-medium transition-opacity hover:opacity-70 ${
        opasno ? 'text-red-600 dark:text-red-400' : 'text-[#024c7d] dark:text-[#60c3ad]'
      }`}
    >
      {naziv}
    </button>
  )
}
