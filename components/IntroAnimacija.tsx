'use client'

// Animacija logoa: FON-ovi krugovi se sklope u kalendar. Crta se kao SVG, pa
// je oštra na svakom ekranu i radi svuda (i u Safari-ju i u iPhone Low Power
// režimu, gde video ne kreće). Kako izgleda koji trenutak računa
// lib/logoAnimacija.ts; ovde se to samo upisuje u SVG, kadar po kadar.
//
// Telefon: splash preko cele aplikacije, samo pri prvoj poseti; dodir preskače.
// Računar: logo pored naslova na početnoj.
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { app } from '@/lib/storage'
import {
  DEBLJINA, GRUPA, KARIKE, KOCKICE, LUKOVI, KRAJ, LINIJA, POMAK_CENTRA, TRAJANJE, VIEWBOX,
  grupaOkoCentra, oko, stanje, type Pravougaonik, type Stanje,
} from '@/lib/logoAnimacija'

const smanjeniPokreti = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Prvi kadar (prazno) se crta već na serveru, pa se pre JavaScript-a ne vidi
// gotov logo koji onda nestane i krene ispočetka.
const POCETAK = stanje(0)

type Delovi = {
  grupa: SVGGElement | null
  lukovi: (SVGPathElement | null)[]
  karike: (SVGRectElement | null)[]
  linija: SVGRectElement | null
  kockice: (SVGRectElement | null)[]
}

function postavi(el: Element | null, ime: string, vrednost: string | number) {
  if (!el) return
  if (vrednost === '') el.removeAttribute(ime)
  else el.setAttribute(ime, String(vrednost))
}

// Upisuje stanje direktno u DOM, kadar po kadar, bez React render-a.
function upisi(d: Delovi, s: Stanje) {
  postavi(d.grupa, 'transform', grupaOkoCentra(s.uvecanje))
  s.lukovi.forEach((l, i) => {
    postavi(d.lukovi[i], 'd', l.d)
    postavi(d.lukovi[i], 'opacity', l.vidljivost === 1 ? '' : l.vidljivost)
  })
  s.karike.forEach((k, i) => {
    postavi(d.karike[i], 'opacity', k.vidljivost)
    postavi(d.karike[i], 'transform', oko(KARIKE[i], 1, 1, k.pomak))
  })
  postavi(d.linija, 'opacity', s.linija.vidljivost)
  postavi(d.linija, 'transform', oko(LINIJA, 1, s.linija.visina))
  s.kockice.forEach((k, i) => {
    postavi(d.kockice[i], 'opacity', k.vidljivost)
    postavi(d.kockice[i], 'transform', oko(KOCKICE[i], k.velicina))
  })
}

function Kocka({ p, refFn, vidljivost, transform }: {
  p: Pravougaonik; refFn: (el: SVGRectElement | null) => void; vidljivost: number; transform: string
}) {
  return (
    <rect
      ref={refFn}
      x={p.x} y={p.y} width={p.w} height={p.h} rx={p.rx} fill={p.boja}
      opacity={vidljivost}
      transform={transform || undefined}
    />
  )
}

// Sam znak. `smeDaKrene` se pita jednom, pre prvog kadra: kad vrati false,
// animacija ne kreće (npr. splash koji je već viđen). Kad je uključeno
// "smanji pokrete", odmah se prikaže gotov logo.
export function AnimiraniLogo({ className, style, smeDaKrene, onKraj }: {
  className?: string
  style?: CSSProperties
  smeDaKrene?: () => boolean
  onKraj?: () => void
}) {
  const svg = useRef<SVGSVGElement>(null)
  const delovi = useRef<Delovi>({ grupa: null, lukovi: [], karike: [], linija: null, kockice: [] })
  // Najnoviji onKraj, a da efekat ne krene ispočetka kad se roditelj iscrta.
  const kraj = useRef(onKraj)
  useEffect(() => { kraj.current = onKraj })

  useEffect(() => {
    if (smeDaKrene && !smeDaKrene()) return
    // Smanjeni pokreti, ili se ne vidi (računarska verzija na telefonu):
    // odmah gotov logo, bez kadrova koje niko ne gleda.
    if (smanjeniPokreti() || !svg.current?.getClientRects().length) {
      upisi(delovi.current, KRAJ)
      kraj.current?.()
      return
    }
    let rafId = 0
    let start: number | null = null
    const kadar = (sad: number) => {
      start ??= sad
      const t = (sad - start) / 1000
      upisi(delovi.current, stanje(t))
      if (t < TRAJANJE) rafId = requestAnimationFrame(kadar)
      else kraj.current?.()
    }
    rafId = requestAnimationFrame(kadar)
    return () => cancelAnimationFrame(rafId)
    // smeDaKrene se pita samo pri prvom prikazu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const s = POCETAK
  return (
    <svg ref={svg} viewBox={VIEWBOX} aria-hidden="true" overflow="visible" className={className} style={style}>
      <g transform={GRUPA}>
        <g ref={(el) => { delovi.current.grupa = el }} transform={grupaOkoCentra(s.uvecanje) || undefined}>
          {LUKOVI.map((l, i) => (
            <path
              key={i}
              ref={(el) => { delovi.current.lukovi[i] = el }}
              d={s.lukovi[i].d || undefined}
              opacity={s.lukovi[i].vidljivost === 1 ? undefined : s.lukovi[i].vidljivost}
              fill="none"
              stroke={l.boja}
              strokeWidth={DEBLJINA}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
          {KARIKE.map((k, i) => (
            <Kocka
              key={i} p={k} refFn={(el) => { delovi.current.karike[i] = el }}
              vidljivost={s.karike[i].vidljivost} transform={oko(k, 1, 1, s.karike[i].pomak)}
            />
          ))}
          <Kocka
            p={LINIJA} refFn={(el) => { delovi.current.linija = el }}
            vidljivost={s.linija.vidljivost} transform={oko(LINIJA, 1, s.linija.visina)}
          />
          {KOCKICE.map((k, i) => (
            <Kocka
              key={i} p={k} refFn={(el) => { delovi.current.kockice[i] = el }}
              vidljivost={s.kockice[i].vidljivost} transform={oko(k, s.kockice[i].velicina)}
            />
          ))}
        </g>
      </g>
    </svg>
  )
}

// Koliko gotov logo ostane na ekranu pre nego što splash počne da nestaje,
// i koliko traje nestajanje.
const ZADRZI_MS = 150
const NESTAJE_MS = 350

// Splash na telefonu, samo pri prvoj poseti. Kad je već viđen (ili je
// uključeno "smanji pokrete"), skripta u layout.tsx ga sakrije pre prvog
// iscrtavanja, a ovde se animacija ni ne pokreće.
export default function IntroAnimacija() {
  const [faza, setFaza] = useState<'pusta' | 'nestaje' | 'gotovo'>('pusta')
  const zatvoren = useRef(false)

  const zatvori = () => {
    if (zatvoren.current) return
    zatvoren.current = true
    setFaza('nestaje')
    setTimeout(() => setFaza('gotovo'), NESTAJE_MS)
  }

  const smeDaKrene = () => {
    if (document.documentElement.classList.contains('fon-bez-uvoda')) return false
    // Na računaru splash ne postoji (lg:hidden), pa se ni ne pamti kao viđen.
    if (window.matchMedia('(min-width: 1024px)').matches) return false
    app.uvodViden.set()
    return true
  }

  if (faza === 'gotovo') return null

  return (
    <div
      data-uvod
      onClick={zatvori}
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-background lg:hidden"
      style={{ opacity: faza === 'nestaje' ? 0 : 1, transition: `opacity ${NESTAJE_MS}ms ease-out` }}
    >
      <AnimiraniLogo
        smeDaKrene={smeDaKrene}
        onKraj={() => setTimeout(zatvori, ZADRZI_MS)}
        className="w-[38vw] max-w-44"
        style={{
          // Centrira se telo kalendara, ne cela kutija sa karikama gore, pa i
          // krugovi na početku stoje tačno na sredini ekrana.
          translate: `0 ${(-POMAK_CENTRA * 100).toFixed(2)}%`,
          scale: faza === 'nestaje' ? '1.2' : '1',
          transition: `scale ${NESTAJE_MS}ms ease-in`,
        }}
      />
    </div>
  )
}
