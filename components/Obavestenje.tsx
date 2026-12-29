import type { ComponentType, ReactNode } from 'react'
import { IconClose, type IconProps } from './Ikone'

export const DUGME_X = `no-hover-lift flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-gray-400 transition-colors
  hover:text-gray-700 dark:text-gray-500 dark:hover:text-gray-200`

export const OBAVESTENJE_DUGME = `inline-flex items-center gap-1.5 rounded-lg bg-[#024c7d]/10 px-3 py-1.5 text-xs font-semibold text-[#024c7d] transition-colors
  hover:bg-[#024c7d]/15 dark:bg-[#60c3ad]/10 dark:text-[#60c3ad] dark:hover:bg-[#60c3ad]/15`

// Obaveštenje na vrhu strane: izmene rokova i rasporeda, prijava ispita. Stoji
// dok ga student ne skloni. `tekst` ide ispod naslova, a `children` ispod
// ikonice, celom širinom.
export default function Obavestenje({ Ikona, naslov, tekst, onZatvori, children }: {
  Ikona: ComponentType<IconProps>
  naslov: string
  tekst: ReactNode
  onZatvori: () => void
  children?: ReactNode
}) {
  return (
    <div className="anim-up liquid-glass mb-4 rounded-2xl py-3 pr-2 pl-4">
      <div className="flex items-start gap-3">
        <Ikona className="mt-1.5 h-[18px] w-[18px] shrink-0 text-amber-500 dark:text-amber-400" />
        <div className="min-w-0 flex-1 pt-1">
          <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">{naslov}</p>
          <div className="mt-0.5 space-y-0.5 text-xs text-gray-600 dark:text-gray-300">{tekst}</div>
        </div>
        <button onClick={onZatvori} className={DUGME_X} aria-label="Skloni obaveštenje">
          <IconClose className="h-4 w-4" />
        </button>
      </div>
      {children}
    </div>
  )
}
