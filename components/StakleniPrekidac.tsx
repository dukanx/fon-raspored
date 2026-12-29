'use client'

import type { ComponentType } from 'react'
import Staklo from './Staklo'

type Opcija<T extends string> = { v: T; label: string; Icon: ComponentType<{ className?: string }> }

const oblik = 'inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium'
const IZABRANO = 'text-[#024c7d] dark:text-[#60c3ad]'
const OBICNO = 'text-gray-500 dark:text-gray-400'
const PODLOGA = 'bg-white shadow-sm dark:bg-gray-700'

// Prekidač prikaza u zaglavlju (Lista/Sedmica, Lista/Kalendar). Pokret i staklo
// su u Staklo.tsx.
export default function StakleniPrekidac<T extends string>({ opcije, vrednost, onIzbor, naziv, usporenje }: {
  opcije: readonly Opcija<T>[]
  vrednost: T
  onIzbor: (v: T) => void
  naziv: string
  usporenje?: number
}) {
  const izabran = Math.max(0, opcije.findIndex(o => o.v === vrednost))
  const natpis = (o: Opcija<T>) => <><o.Icon className="h-4 w-4" /><span>{o.label}</span></>

  return (
    <Staklo
      role="group"
      aria-label={naziv}
      className="liquid-glass inline-flex rounded-full p-1"
      izabran={izabran}
      onIzbor={i => onIzbor(opcije[i].v)}
      podlogaKlasa={PODLOGA}
      rast={{ sirina: 16, visina: 9 }}
      usporenje={usporenje}
      dugmad={(spremno, izaberi) => opcije.map((o, i) => (
        <button
          key={o.v}
          type="button"
          data-opcija=""
          aria-pressed={i === izabran}
          onClick={() => izaberi(i)}
          className={`no-hover-lift relative z-10 ${oblik} outline-offset-2 focus-visible:outline-2 focus-visible:outline-[#024c7d] dark:focus-visible:outline-[#60c3ad]
            ${i === izabran ? IZABRANO : OBICNO} ${!spremno && i === izabran ? PODLOGA : ''}`}
        >
          <span className={`inline-flex items-center gap-1.5 ${spremno ? 'opacity-0' : ''}`}>{natpis(o)}</span>
        </button>
      ))}
      natpisi={(izabrano, pritisnuto) => (
        <div className={`absolute inset-0 flex p-1 ${izabrano ? IZABRANO : OBICNO}`}>
          {opcije.map((o, i) => (
            <span key={o.v} className={`${oblik} transition-opacity duration-150 ${pritisnuto === i ? 'opacity-50' : ''}`}>{natpis(o)}</span>
          ))}
        </div>
      )}
    />
  )
}
