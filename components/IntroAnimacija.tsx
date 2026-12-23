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
export function AnimiraniLogo({ className, style, smeDaKrene, onKraj, naSvg }: {
  className?: string
  style?: CSSProperties
  smeDaKrene?: () => boolean
  onKraj?: () => void
  naSvg?: (el: SVGSVGElement | null) => void // za merenje položaja (splash)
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
    <svg ref={(el) => { svg.current = el; naSvg?.(el) }} viewBox={VIEWBOX} aria-hidden="true" overflow="visible" className={className} style={style}>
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

// Koliko gotov logo ostane na ekranu pre nego što splash krene da nestaje,
// koliko traje nestajanje (fade), i koliko let logoa u zaglavlje početne.
const ZADRZI_MS = 120
const NESTAJE_MS = 350
const LET_MS = 550
const KRATAK_MS = 650 // malo duže od CSS animacije kratkog splash-a (0,6 s)

// Klase na <html> kojima se splash dogovara sa početnom (v. globals.css):
// dok splash traje, mali logo i naslov u zaglavlju su sakriveni (skripta u
// layout.tsx doda klasu još pre prvog iscrtavanja); kad veliki logo sleti,
// mali se pokaže, a iz njega izađe naslov.
const U_TOKU = 'fon-uvod-u-toku'
const SLETEO = 'fon-logo-sleteo'

// Mali logo u zaglavlju početne, ako je na ekranu. Na drugim stranama ga
// nema (prva poseta može biti i deljeni link ili /raspored), pa splash tamo
// samo nestane.
function ciljLogoa(): DOMRect | null {
  const img = document.querySelector('[data-logo-meta] img')
  if (!img) return null
  const r = img.getBoundingClientRect()
  if (!r.width || r.bottom < 0 || r.top > window.innerHeight) return null
  return r
}

// Splash na telefonu, samo pri prvoj poseti. Kad je već viđen (ili je
// uključeno "smanji pokrete"), skripta u layout.tsx ga sakrije pre prvog
// iscrtavanja, a ovde se animacija ni ne pokreće.
//
// Kraj na početnoj (FLIP): izmeri se gde je veliki logo (First) i gde je mali
// u zaglavlju (Last), izračuna se pomeraj i smanjenje između njih (Invert), i
// veliki logo se tim transform-om odveze na mesto malog dok pozadina nestaje
// (Play). Poslednji kadar animacije je tačno statičan logo, pa se zamena ne
// vidi. Na drugoj strani, ili kad se dodirom preskoči, splash samo nestane.
export default function IntroAnimacija() {
  const [faza, setFaza] = useState<'pusta' | 'leti' | 'nestaje' | 'gotovo'>('pusta')
  const [let_, setLet] = useState<{ dx: number; dy: number; s: number } | null>(null)
  const zatvoren = useRef(false)
  const logo = useRef<SVGSVGElement | null>(null)

  const otkrijZaglavlje = (sleteo: boolean) => {
    const html = document.documentElement
    html.classList.remove(U_TOKU)
    if (sleteo) html.classList.add(SLETEO)
  }

  // Dodir ili druga strana: samo fade, a zaglavlje se odmah otkrije ispod.
  const nestani = () => {
    if (zatvoren.current) return
    zatvoren.current = true
    otkrijZaglavlje(false)
    setFaza('nestaje')
    setTimeout(() => setFaza('gotovo'), NESTAJE_MS)
  }

  const zavrsi = () => {
    if (zatvoren.current) return
    const cilj = ciljLogoa()
    const izvor = logo.current?.getBoundingClientRect()
    if (!cilj || !izvor?.width) return nestani()
    zatvoren.current = true
    setLet({ dx: cilj.left - izvor.left, dy: cilj.top - izvor.top, s: cilj.width / izvor.width })
    setFaza('leti')
    setTimeout(() => {
      // Mali logo se pokaže tačno ispod velikog, pa se splash skloni u
      // sledećem kadru: između ta dva nema trenutka bez logoa.
      otkrijZaglavlje(true)
      requestAnimationFrame(() => setFaza('gotovo'))
    }, LET_MS)
  }

  const smeDaKrene = () => {
    const html = document.documentElement
    if (html.classList.contains('fon-bez-uvoda')) return false
    // Kratak splash (hladan start instalirane aplikacije) ide samo kroz CSS,
    // od prvog iscrtavanja; ovde se posle njega samo skloni iz DOM-a.
    if (html.classList.contains('fon-uvod-kratak')) {
      setTimeout(() => setFaza('gotovo'), KRATAK_MS)
      return false
    }
    // Na računaru splash ne postoji (lg:hidden), pa se ni ne pamti kao viđen.
    if (window.matchMedia('(min-width: 1024px)').matches) {
      otkrijZaglavlje(false)
      return false
    }
    app.uvodViden.set()
    return true
  }

  if (faza === 'gotovo') return null

  const leti = faza === 'leti' && let_
  const kriva = 'cubic-bezier(0.65, 0, 0.35, 1)'
  return (
    <div
      data-uvod
      onClick={nestani}
      className="fixed inset-0 z-[9999] flex items-center justify-center lg:hidden"
      style={{
        opacity: faza === 'nestaje' ? 0 : 1,
        transition: `opacity ${NESTAJE_MS}ms ease-out`,
        pointerEvents: leti ? 'none' : undefined,
      }}
    >
      {/* Pozadina je poseban sloj: dok logo leti, nestaje samo ona. */}
      <div
        className="absolute inset-0 bg-background"
        style={{ opacity: leti ? 0 : 1, transition: `opacity ${LET_MS}ms ease-out` }}
      />
      {/* Kratak splash: gotov logo se samo pojavi, pa splash nestane (CSS). */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        data-uvod-kratak
        src="/logo.svg"
        alt=""
        className="relative hidden w-[38vw] max-w-44"
        style={{ translate: `0 ${(-POMAK_CENTRA * 100).toFixed(2)}%` }}
      />
      <AnimiraniLogo
        smeDaKrene={smeDaKrene}
        onKraj={() => setTimeout(zavrsi, ZADRZI_MS)}
        naSvg={(el) => { logo.current = el }}
        className="relative w-[38vw] max-w-44 [.fon-uvod-kratak_&]:hidden"
        style={{
          // Centrira se telo kalendara, ne cela kutija sa karikama gore, pa i
          // krugovi na početku stoje tačno na sredini ekrana.
          translate: `0 ${(-POMAK_CENTRA * 100).toFixed(2)}%`,
          scale: faza === 'nestaje' ? '1.2' : '1',
          transformOrigin: leti ? '0 0' : undefined,
          transform: leti ? `translate(${let_.dx}px, ${let_.dy}px) scale(${let_.s})` : undefined,
          transition: leti ? `transform ${LET_MS}ms ${kriva}` : `scale ${NESTAJE_MS}ms ease-in`,
        }}
      />
    </div>
  )
}
