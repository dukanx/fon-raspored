'use client'

import type { ReactNode } from 'react'
import { TabPrekidac } from './Navigacija'

// Isti vrh za Raspored, Rokove i Izmenu: naslov je ime taba, ispod je grupa.
// Desno su dugmići tog taba, a u sredini (samo na računaru) prekidač tabova.
export default function ZaglavljeTaba({ naslov, podnaslov, children }: {
  naslov: string
  podnaslov?: string
  children?: ReactNode
}) {
  return (
    <div className="flex items-start justify-between gap-3 sm:grid sm:grid-cols-[1fr_auto_1fr]">
      <div className="min-w-0">
        <h1 className="truncate text-xl font-semibold tracking-tight text-gray-900 dark:text-gray-100">{naslov}</h1>
        {podnaslov !== undefined && (
          // Dok se podaci ne pročitaju, red drži visinu da ostatak ne poskoči.
          <p className="mt-0.5 truncate text-sm text-gray-500 dark:text-gray-400">{podnaslov || '\u00a0'}</p>
        )}
      </div>
      <TabPrekidac />
      <div className="flex shrink-0 items-center gap-2 sm:justify-self-end">{children}</div>
    </div>
  )
}

// "Grupa D2, Informacione tehnologije", isto na Rasporedu i Rokovima.
export const opisGrupe = (grupa: string | null, smer: string | null) =>
  [grupa && `Grupa ${grupa}`, smer].filter(Boolean).join(', ')
