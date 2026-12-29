'use client'

import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { type IconProps } from './Ikone'

export type TourFeature = {
  icon: (p: IconProps) => React.JSX.Element
  title: string
  desc: string
}

export type TourSlide = {
  key: string
  icon: (p: IconProps) => React.JSX.Element
  title: string
  // Opciono - na slajdu koji je samo spisak stavki podnaslov je vata.
  desc?: string
  features?: TourFeature[]
  // Kad slajd ima sopstvenu akciju (npr. "Idi na Izmenu") umesto generičkog
  // "Dalje". Dobija `dalje` (sledeći slajd ili kraj tura) ako tur posle nje ide
  // dalje; bez toga akcija sama zatvara tur.
  primaryLabel?: string
  onPrimary?: (dalje: () => void) => void
  // Akcija je u toku (dugmad čekaju) i poruka ako nije uspela.
  radi?: boolean
  greska?: string | null
  // Zamena za "Preskoči" (npr. "Kasnije") kad slajd ima sopstvenu akciju.
  secondaryLabel?: string
  // Bitan slajd - "Preskoči" na RANIJEM slajdu skoči direktno na njega umesto
  // da zatvori ceo tur (npr. "Podesi termine" ne sme da se preskoči nezapaženo).
  important?: boolean
  // Slajd je upravo prikazan.
  onVidjen?: () => void
}

// Generički multi-slajd popup (ikonica-bedž, naslov, feature-red) sa
// navigacijom kroz slajdove. Sa jednim slajdom je običan prozor (NotificationIntro).
// Namerno bez screenshotova (vidi FirstRunOverlays.tsx za zašto je
// Tutorial.tsx sa screenshotovima isključen).
export default function AppTour({
  slides,
  onClose,
}: {
  slides: TourSlide[]
  onClose: () => void
}) {
  const [index, setIndex] = useState(0)
  // Smer poslednjeg prelaza (1 napred, -1 nazad preko tačkica): sadržaj ulazi
  // sa te strane.
  const [dir, setDir] = useState(1)
  const slide = slides[index]
  const isLast = index === slides.length - 1

  function go(i: number) {
    setDir(i >= index ? 1 : -1)
    setIndex(i)
  }

  function next() {
    if (isLast) onClose()
    else go(index + 1)
  }

  // "Preskoči" ne sme da preskoči bitan slajd koji tek dolazi - skoči na njega.
  function skip() {
    const nextImportant = slides.findIndex((s, i) => i > index && s.important)
    if (nextImportant !== -1) go(nextImportant)
    else onClose()
  }

  // Enter = glavno dugme (Dalje / Gotovo / sopstvena akcija slajda), Esc = zatvori.
  const primary = () => {
    if (slide.radi) return
    if (slide.onPrimary) slide.onPrimary(next)
    else next()
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter') { e.preventDefault(); primary() }
      else if (e.key === 'Escape') { e.preventDefault(); onClose() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const { onVidjen } = slide
  useEffect(() => { onVidjen?.() }, [onVidjen])

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-100 flex items-end justify-center bg-black/40 px-4 py-6 backdrop-blur-sm sm:items-center"
    >
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: [0.2, 0.7, 0.2, 1] }}
        // Na desktopu je modal centriran, pa bi različite visine slajdova
        // pomerale dugmad pri svakom "Dalje". Fiksna minimalna visina + mt-auto
        // na podnožju drže tačkice i dugmad na istom mestu kroz ceo tur.
        // Na mobilnom isto obezbeđuje grid sa svim slajdovima ispod.
        className={`liquid-glass w-full max-w-sm max-h-[85vh] overflow-y-auto rounded-[1.75rem] p-6 ring-1 ring-[#024c7d]/15 dark:ring-white/15 sm:flex sm:flex-col ${slides.length > 1 ? 'sm:min-h-152' : ''}`}
      >
        {/* Kartica je stalno visoka koliko najviši slajd: svi slajdovi su
            nevidljivo naslagani u istoj ćeliji grida, a preko njih ide vidljivi.
            Na telefonu je kartica zalepljena za dno, pa bi joj se inače vrh
            penjao i spuštao na svakom "Dalje". */}
        <div className="grid overflow-hidden">
          {slides.map(s => (
            <div key={s.key} aria-hidden="true" className="invisible col-start-1 row-start-1">
              <SlideContent slide={s} />
            </div>
          ))}
          {/* relative: popLayout izlazni sadržaj apsolutno pozicionira u
              odnosu na ovaj blok, pa stari i novi slajd idu istovremeno. */}
          <div className="relative col-start-1 row-start-1">
            <AnimatePresence mode="popLayout" initial={false} custom={dir}>
              <motion.div
                key={slide.key}
                custom={dir}
                variants={{
                  enter: (d: number) => ({ opacity: 0, x: 24 * d }),
                  center: { opacity: 1, x: 0 },
                  exit: (d: number) => ({ opacity: 0, x: -24 * d }),
                }}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.2, ease: [0.2, 0.7, 0.2, 1] }}
                className="w-full"
              >
                <SlideContent slide={slide} />
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {/* Podnožje: sm:mt-auto ga lepi za dno kartice, pa tačkice i dugmad
            stoje na istom mestu bez obzira na dužinu slajda. */}
        <div className="sm:mt-auto">
          {slides.length > 1 && (
            <div className="mt-5 flex items-center justify-center gap-1.5">
              {slides.map((s, i) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => go(i)}
                  aria-label={`Slajd ${i + 1}`}
                  className="p-1 -m-1"
                >
                  <span
                    className={`block h-1.5 rounded-full transition-all ${
                      i === index
                        ? 'w-4 bg-[#024c7d] dark:bg-[#60c3ad]'
                        : 'w-1.5 bg-[#024c7d]/20 dark:bg-[#60c3ad]/25 hover:bg-[#024c7d]/40 dark:hover:bg-[#60c3ad]/40'
                    }`}
                  />
                </button>
              ))}
            </div>
          )}

          <div className="mt-5 space-y-2">
            <button
              onClick={primary}
              disabled={slide.radi}
              className={`w-full rounded-xl bg-[#024c7d] py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#013d6a] dark:bg-[#60c3ad] dark:text-[#024c7d] dark:hover:bg-[#4db3a0] ${slide.radi ? 'cursor-wait opacity-60' : ''}`}
            >
              {slide.primaryLabel ?? (isLast ? 'Gotovo' : 'Dalje')}
            </button>
            {(slide.onPrimary || !isLast) && (
              <button
                onClick={skip}
                disabled={slide.radi}
                className="w-full rounded-xl py-2.5 text-sm font-medium text-gray-500 transition-colors hover:bg-white/70 dark:text-gray-400 dark:hover:bg-gray-800/60"
              >
                {slide.secondaryLabel ?? 'Preskoči'}
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}

function SlideContent({ slide }: { slide: TourSlide }) {
  return (
    <>
      <div className="flex flex-col items-center text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#024c7d]/10 text-[#024c7d] dark:bg-[#60c3ad]/15 dark:text-[#60c3ad]">
          <slide.icon className="h-7 w-7" />
        </span>
        <h2 className="mt-4 text-lg font-semibold text-gray-900 dark:text-gray-100">
          {slide.title}
        </h2>
        {slide.desc && (
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {slide.desc}
          </p>
        )}
      </div>

      {slide.features && slide.features.length > 0 && (
        <div className="mt-5 space-y-2.5">
          {slide.features.map(f => (
            <div
              key={f.title}
              className="flex items-start gap-3 rounded-2xl border border-[#024c7d]/10 p-3 dark:border-white/10"
            >
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#024c7d]/10 text-[#024c7d] dark:bg-[#60c3ad]/15 dark:text-[#60c3ad]">
                <f.icon className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-medium text-gray-900 dark:text-gray-100">{f.title}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">{f.desc}</p>
              </div>
            </div>
          ))}
        </div>
      )}
      {slide.greska && <p className="mt-3 text-center text-xs text-red-500">{slide.greska}</p>}
    </>
  )
}
