'use client'

import { useState } from 'react'
import Modal from '@/components/Modal'
import { IconClose, IconInfo } from '@/components/Ikone'
import { sazetakIzmena, sekcijeIzmena, type RedIzmene } from '@/lib/redoviIzmena'

const GLASS = 'liquid-glass'

// Do ovoliko izmena staje u sam prozor; kad ih je više, spisak je u kartici na
// dodir, da na telefonu ne odgura kalendar sa ekrana.
const STAJE_ODMAH = 3

export interface GrupaIzmena {
  naslov?: string // "Januarski"; na Rasporedu nema grupa
  redovi: RedIzmene[]
}

const DUGME_X = `no-hover-lift flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-gray-400 transition-colors
  hover:text-gray-700 dark:text-gray-500 dark:hover:text-gray-200`

function Red({ red }: { red: RedIzmene }) {
  const nema = red.vrsta === 'nema'
  return (
    <li className="flex gap-3 py-2">
      <div className="w-24 shrink-0 tabular-nums">
        {red.levo.map((d, i) => (
          <p
            key={i}
            className={`leading-snug ${i === 0 ? 'text-sm' : 'text-xs'} ${nema ? 'line-through' : ''} ${
              d.novo ? 'font-semibold text-[#024c7d] dark:text-[#60c3ad]' : 'text-gray-500 dark:text-gray-400'}`}
          >
            {d.tekst}
          </p>
        ))}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm leading-snug font-medium text-gray-900 dark:text-gray-100">{red.predmet}</p>
        <p className="text-xs leading-snug text-gray-500 dark:text-gray-400">
          {red.sta}
          {red.staro && <>{red.sta && ', '}bilo <s>{red.staro}</s></>}
        </p>
      </div>
    </li>
  )
}

// `saNaslovima`: jedna jedina vrsta izmene u prozoru već piše u rečenici iznad.
function Spisak({ grupa, saNaslovima }: { grupa: GrupaIzmena; saNaslovima: boolean }) {
  return (
    <section>
      {grupa.naslov && <h4 className="text-sm font-semibold text-gray-900 dark:text-gray-100">{grupa.naslov}</h4>}
      {sekcijeIzmena(grupa.redovi).map(s => (
        <div key={s.vrsta} className="mt-2 first:mt-0">
          {saNaslovima && <p className="text-xs text-gray-500 dark:text-gray-400">{s.naslov}</p>}
          <ul className="divide-y divide-[#024c7d]/10 dark:divide-white/10">
            {s.redovi.map(r => <Red key={r.kljuc} red={r} />)}
          </ul>
        </div>
      ))}
    </section>
  )
}

// Prozor "Ispiti su izmenjeni" / "Raspored je izmenjen" na vrhu strane. Stoji
// dok ga student ne zatvori (✕ ili "Skloni obaveštenje"); tek tada strana pamti
// novo stanje (onZatvori). Zatvaranje kartice sa spiskom ga ne sklanja.
// `azurirano` kaže studentu da su izmene već u prikazu ispod, pa ne mora ništa
// da proverava ni da menja.
export default function IzmenaBaner({
  naslov,
  grupe,
  azurirano,
  onZatvori,
}: {
  naslov: string
  grupe: GrupaIzmena[]
  azurirano: string
  onZatvori: () => void
}) {
  const [otvoren, setOtvoren] = useState(false)
  const redovi = grupe.flatMap(g => g.redovi)
  const odmah = redovi.length <= STAJE_ODMAH
  const saNaslovima = !odmah || sekcijeIzmena(redovi).length > 1

  return (
    <div className={`anim-up mb-4 rounded-2xl py-3 pr-2 pl-4 ${GLASS}`}>
      <div className="flex items-start gap-3">
        <IconInfo className="mt-1.5 h-[18px] w-[18px] shrink-0 text-amber-500 dark:text-amber-400" />
        <div className="min-w-0 flex-1 pt-1">
          <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">{naslov}</p>
          <p className="mt-0.5 text-xs text-gray-600 dark:text-gray-300">{sazetakIzmena(redovi)}</p>
          <p className="mt-0.5 text-xs font-medium text-gray-900 dark:text-gray-100">{azurirano}</p>
        </div>
        <button onClick={onZatvori} className={DUGME_X} aria-label="Skloni obaveštenje">
          <IconClose className="h-4 w-4" />
        </button>
      </div>

      {odmah ? (
        <div className="mt-2 space-y-3 pr-2">
          {grupe.map((g, i) => <Spisak key={i} grupa={g} saNaslovima={saNaslovima} />)}
        </div>
      ) : (
        <button
          onClick={() => setOtvoren(true)}
          className="mt-2 ml-[30px] rounded-lg bg-[#024c7d]/10 px-3 py-1.5 text-xs font-semibold text-[#024c7d] transition-colors
                     hover:bg-[#024c7d]/15 dark:bg-[#60c3ad]/10 dark:text-[#60c3ad] dark:hover:bg-[#60c3ad]/15"
        >
          Pogledaj šta je izmenjeno
        </button>
      )}

      <Modal
        open={otvoren}
        onClose={() => setOtvoren(false)}
        overlayClassName="z-100 flex items-end justify-center bg-black/40 px-4 py-6 backdrop-blur-sm sm:items-center"
        // Skoro neprovidna, a ne staklo: spisak je dug, pa mora da se čita bez napora.
        className={`flex max-h-full w-full flex-col overflow-hidden rounded-2xl bg-white/95 shadow-xl ring-1 ring-[#024c7d]/15 backdrop-blur-xl
          dark:bg-gray-900/95 dark:ring-white/15
          ${grupe.length > 1 ? 'max-w-md lg:max-w-4xl' : 'max-w-md'}`}
      >
        <div className="flex items-start justify-between gap-3 py-3 pr-3 pl-5">
          <div className="min-w-0 pt-1">
            <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100">{naslov}</h3>
            <p className="mt-0.5 text-xs text-gray-600 dark:text-gray-300">{azurirano}</p>
          </div>
          <button onClick={() => setOtvoren(false)} className={DUGME_X} aria-label="Zatvori spisak">
            <IconClose className="h-4 w-4" />
          </button>
        </div>
        <div className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4 ${
          grupe.length > 1 ? 'space-y-6 lg:grid lg:grid-cols-2 lg:gap-x-10 lg:space-y-0' : ''}`}>
          {grupe.map((g, i) => <Spisak key={i} grupa={g} saNaslovima={saNaslovima} />)}
        </div>
        <div className={`border-t border-[#024c7d]/10 px-5 py-4 dark:border-white/10 ${
          grupe.length > 1 ? 'lg:flex lg:justify-end' : ''}`}>
          <button
            onClick={() => { setOtvoren(false); onZatvori() }}
            className={`w-full rounded-xl bg-[#024c7d] px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#013d6a]
              dark:bg-[#60c3ad] dark:text-[#024c7d] dark:hover:bg-[#4db3a0] ${grupe.length > 1 ? 'lg:w-auto' : ''}`}
          >
            Skloni obaveštenje
          </button>
        </div>
      </Modal>
    </div>
  )
}
