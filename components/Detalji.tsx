'use client'

import { useEffect, useLayoutEffect, useRef } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'

const KRIVA = [0.2, 0.7, 0.2, 1] as const

// Kartica sa detaljima ispod kalendara (Rokovi) i sedmice (Raspored). Na prvi
// dodir se raširi, na zatvaranje skupi, a kad se izabere drugi dan ili predmet
// ostaje na mestu: sadržaj se zameni, a visina isklizi do nove.
//
// `kljuc` kaže šta je izabrano (null = zatvoreno). `smer` je strana sa koje
// novi sadržaj ulazi: 1 zdesna (kasniji dan), -1 sleva (raniji), 0 odozdo.
// Stari sadržaj nema izlaznu animaciju, da brzo dodirivanje dana ne čeka.
export default function Detalji({ kljuc, smer = 0, razmakClass, className, children }: {
  kljuc: string | null
  smer?: -1 | 0 | 1
  // Razmak iznad kartice. Unutra je, da se skupi zajedno sa njom.
  razmakClass: string
  className: string
  children: React.ReactNode
}) {
  const bezPokreta = useReducedMotion()
  return (
    <AnimatePresence initial={false}>
      {kljuc !== null && (
        // Visina ide preko reda mreže (0fr → 1fr), ne preko `height`: tako je
        // uvek deo stvarne visine sadržaja, pa ne poskoči ni kad se drugi dan
        // dodirne dok se kartica još širi. Isecanje je šire od kartice (do
        // ivica strane i 24px ispod), da ne odseče njenu senku.
        <motion.div
          key="detalji"
          initial={{ gridTemplateRows: '0fr', marginBottom: 0, opacity: 0 }}
          animate={{ gridTemplateRows: '1fr', marginBottom: -24, opacity: 1 }}
          exit={{ gridTemplateRows: '0fr', marginBottom: 0, opacity: 0, transition: { duration: bezPokreta ? 0 : 0.18, ease: KRIVA } }}
          transition={{ duration: bezPokreta ? 0 : 0.26, ease: KRIVA }}
          className="-mx-3 grid grid-cols-[minmax(0,1fr)] sm:-mx-6"
        >
          <div className="min-h-0 overflow-hidden px-3 sm:px-6">
            <div className={`pb-6 ${razmakClass}`}>
              <div className={className}>
                <Zamena kljuc={kljuc} smer={smer}>{children}</Zamena>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function Zamena({ kljuc, smer, children }: { kljuc: string; smer: number; children: React.ReactNode }) {
  const okvir = useRef<HTMLDivElement>(null)
  const prethodni = useRef(kljuc)
  const visina = useRef(0)
  const animacija = useRef<Animation | null>(null)
  const bezPokreta = useReducedMotion()

  // Poslednja iscrtana visina, i usred animacije, pa sledeća kreće odatle.
  useEffect(() => {
    const el = okvir.current
    if (!el) return
    const posmatrac = new ResizeObserver(() => { visina.current = el.offsetHeight })
    posmatrac.observe(el)
    return () => posmatrac.disconnect()
  }, [])

  // Bez `fill`: posle animacije visina je opet `auto`, pa kartica normalno
  // raste (npr. dok se kuca beleška).
  useLayoutEffect(() => {
    const el = okvir.current
    if (!el || prethodni.current === kljuc) return
    prethodni.current = kljuc
    animacija.current?.cancel()
    const od = visina.current
    const dok = el.offsetHeight
    if (bezPokreta || !od || od === dok) return
    animacija.current = el.animate(
      [{ height: `${od}px`, overflow: 'hidden' }, { height: `${dok}px`, overflow: 'hidden' }],
      { duration: 220, easing: `cubic-bezier(${KRIVA.join(',')})` },
    )
  }, [kljuc, bezPokreta])

  const odakle: Record<string, string> = smer ? { '--dx': `${smer * 16}px` } : { '--dy': '10px' }

  return (
    <div ref={okvir}>
      <div
        key={kljuc}
        className="detalji-in"
        style={odakle as React.CSSProperties}
      >
        {children}
      </div>
    </div>
  )
}
