'use client'

import { useState } from 'react'
import Expand from '@/components/Expand'
import { IconClose, IconInfo } from '@/components/Ikone'
import { brojPromena } from '@/lib/izmene'

// Žuti prozor "… je izmenjen · N promena · Prikaži" na vrhu Rasporeda i Rokova.
// Sklopljen, jer bi na telefonu spisak promena zauzeo pola ekrana. Stoji dok ga
// student ne zatvori na ✕; tek tada strana pamti novo stanje (onZatvori).
export default function IzmenaBaner({
  naslov,
  broj,
  onZatvori,
  children,
}: {
  naslov: string
  broj: number
  onZatvori: () => void
  children: React.ReactNode
}) {
  const [otvoren, setOtvoren] = useState(false)
  return (
    <div className="anim-up mb-4 flex items-start gap-3 px-4 py-3 rounded-xl
                    bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800">
      <IconInfo className="mt-0.5 h-4 w-4 shrink-0 text-amber-500 dark:text-amber-400" />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-amber-800 dark:text-amber-300">
          {naslov}
          <span className="font-normal text-amber-700 dark:text-amber-400">
            {' '}· {brojPromena(broj)}
          </span>
          <button
            onClick={() => setOtvoren(o => !o)}
            className="ml-2 text-xs font-medium text-amber-700 underline underline-offset-2 dark:text-amber-400"
          >
            {otvoren ? 'Sakrij' : 'Prikaži'}
          </button>
        </p>
        <Expand open={otvoren}>{children}</Expand>
      </div>
      <button
        onClick={onZatvori}
        className="text-amber-400 dark:text-amber-600 hover:text-amber-600 dark:hover:text-amber-400 transition-colors mt-0.5 shrink-0"
        aria-label="Zatvori"
      >
        <IconClose className="h-4 w-4" />
      </button>
    </div>
  )
}
