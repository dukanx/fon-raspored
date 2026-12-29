'use client'

import { useEffect, useLayoutEffect, useRef, useState, type ComponentType, type PointerEvent } from 'react'
import { animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform, useVelocity, type MotionValue } from 'motion/react'

// Prekidač sa podlogom koja se ponaša kao kap stakla: u mirovanju je obična
// bela pilula, a dok putuje ili dok je držiš podigne se, proširi i postane
// providna. Može i da se prevuče prstom.
//
// Sve se računa iz dva broja, oba na opruzi:
//   sredina  gde je centar pilule (px od leve ivice trake)
//   dizanje  0 = leži kao obična pilula, 1 = podignuto staklo
// Širina, visina, providnost i ivica su formule od ta dva broja i brzine, pa se
// pokret prekida i okreće u svakom trenutku bez skoka.
//
// Safari ne ume da savije ono što je ISPOD elementa (SVG filter u
// backdrop-filter-u), pa se natpisi crtaju dvaput: osnovni sloj ima rupu u
// obliku pilule, a u piluli je kopija istih natpisa, malo uvećana. Uz levu i
// desnu ivicu kopija je okrenuta kao u ogledalu, što izgleda kao prelamanje.

type Opcija<T extends string> = { v: T; label: string; Icon: ComponentType<{ className?: string }> }
type Mera = { sredina: number; sirina: number }
type Mere = { traka: number; visinaTrake: number; vrh: number; visina: number; dugmad: Mera[] }

const RUB = 8 // širina ogledalske trake uz ivicu
const SABIJANJE = 1.25 // koliko je slika u toj traci zbijena
const POMAK_ZA_PREVLACENJE = 6 // do ovoliko px je i dalje običan dodir

const ogranici = (n: number, od: number, do_: number) => Math.min(do_, Math.max(od, n))

// Preko kraja trake pilula popušta sve teže i nikad ne ode dalje od `najvise`.
function popusti(x: number, dugmad: Mera[], najvise: number): number {
  const u = ogranici(x, dugmad[0].sredina, dugmad[dugmad.length - 1].sredina)
  return u + ((x - u) * najvise) / (najvise + Math.abs(x - u))
}

const dugmeKlasa = 'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium'
const IZABRANO = 'text-[#024c7d] dark:text-[#60c3ad]'
const OBICNO = 'text-gray-500 dark:text-gray-400'

function Natpis<T extends string>({ o }: { o: Opcija<T> }) {
  return (
    <>
      <o.Icon className="h-4 w-4" />
      <span>{o.label}</span>
    </>
  )
}

// Kopija svih natpisa kakva se vidi kroz staklo.
function Kopija<T extends string>({ opcije, transform, sirina, visina }: {
  opcije: readonly Opcija<T>[]; transform: MotionValue<string>; sirina: number; visina: number
}) {
  return (
    <motion.div
      className={`absolute left-0 top-0 flex origin-top-left p-1 ${IZABRANO}`}
      style={{ transform, width: sirina, height: visina }}
    >
      {opcije.map(o => <span key={o.v} className={`${dugmeKlasa} shrink-0`}><Natpis o={o} /></span>)}
    </motion.div>
  )
}

export default function StakleniPrekidac<T extends string>({ opcije, vrednost, onIzbor, naziv, usporenje = 1, className = '' }: {
  opcije: readonly Opcija<T>[]
  vrednost: T
  onIzbor: (v: T) => void
  naziv: string
  /** Koliko puta sporije ide pokret (samo za probnu stranu). */
  usporenje?: number
  className?: string
}) {
  const bezPokreta = useReducedMotion()
  const trakaRef = useRef<HTMLDivElement>(null)
  const [mere, setMere] = useState<Mere | null>(null)
  const [pritisnuto, setPritisnuto] = useState<T | null>(null)

  const sredina = useMotionValue(0)
  const sirina = useMotionValue(0)
  const dizanje = useMotionValue(0)
  const brzina = useVelocity(sredina)

  const izabran = Math.max(0, opcije.findIndex(o => o.v === vrednost))
  const cilj = useRef(0)
  const drzi = useRef(false)
  // Dodir koji je u toku: gde je počeo i koliko je prst daleko od centra pilule.
  const dodir = useRef<{ id: number; x: number; odmak: number; vuce: boolean } | null>(null)
  const preskociKlik = useRef(false)

  const opruga = (stiffness: number, damping: number) =>
    ({ type: 'spring', stiffness: stiffness / usporenje ** 2, damping: damping / usporenje } as const)

  const digni = () => { if (!bezPokreta) animate(dizanje, 1, opruga(700, 42)) }
  const spusti = () => { animate(dizanje, 0, bezPokreta ? { duration: 0 } : opruga(420, 21)) }

  function idiNa(i: number, pocetnaBrzina?: number) {
    const m = mere?.dugmad[i]
    if (!m) return
    cilj.current = m.sredina
    if (bezPokreta) {
      sredina.jump(m.sredina)
      sirina.jump(m.sirina)
      return
    }
    if (Math.abs(sredina.get() - m.sredina) > 1) digni()
    else if (!drzi.current) spusti()
    // Opruga kreće od trenutnog mesta i brzine, pa se prst i pokret nastavljaju.
    animate(sredina, m.sredina, { ...opruga(360, 31), ...(pocetnaBrzina !== undefined && { velocity: pocetnaBrzina }) })
    animate(sirina, m.sirina, opruga(360, 34))
  }

  // Staklo se spušta malo pre nego što stigne, pa se smirivanje vidi na mestu.
  useMotionValueEvent(sredina, 'change', x => {
    if (!drzi.current && dizanje.get() > 0 && Math.abs(x - cilj.current) < 5) spusti()
  })

  // Mere stvarnih dugmadi (menjaju se kad se učita font ili okrene telefon).
  useLayoutEffect(() => {
    const traka = trakaRef.current
    if (!traka) return
    const izmeri = () => {
      const dugmad = [...traka.querySelectorAll<HTMLElement>('[data-opcija]')]
      if (!dugmad.length || !dugmad[0].offsetWidth) return
      setMere({
        traka: traka.clientWidth,
        visinaTrake: traka.clientHeight,
        vrh: dugmad[0].offsetTop,
        visina: dugmad[0].offsetHeight,
        dugmad: dugmad.map(d => ({ sredina: d.offsetLeft + d.offsetWidth / 2, sirina: d.offsetWidth })),
      })
    }
    izmeri()
    const posmatrac = new ResizeObserver(izmeri)
    posmatrac.observe(traka)
    return () => posmatrac.disconnect()
  }, [])

  const postavljeno = useRef<Mere | null>(null)
  useLayoutEffect(() => {
    if (!mere) return
    if (postavljeno.current !== mere) {
      // Prvo merenje ili nova širina: bez pokreta.
      postavljeno.current = mere
      cilj.current = mere.dugmad[izabran].sredina
      sredina.jump(mere.dugmad[izabran].sredina)
      sirina.jump(mere.dugmad[izabran].sirina)
      return
    }
    if (cilj.current !== mere.dugmad[izabran].sredina) idiNa(izabran)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- pokreće se samo na izbor i mere
  }, [mere, izabran])

  useEffect(() => () => { drzi.current = false }, [])

  function izaberi(i: number, pocetnaBrzina?: number) {
    // Pokret kreće odmah, ne čeka da se strana ispod prekidača iscrta.
    idiNa(i, pocetnaBrzina)
    if (i !== izabran) onIzbor(opcije[i].v)
  }

  function naDodir(e: PointerEvent<HTMLDivElement>) {
    if (!mere || e.button !== 0 || dodir.current) return
    preskociKlik.current = false
    const x = e.clientX - (trakaRef.current?.getBoundingClientRect().left ?? 0) - 1
    const i = mere.dugmad.findIndex(m => Math.abs(x - m.sredina) <= m.sirina / 2)
    if (i !== izabran) {
      if (i >= 0) setPritisnuto(opcije[i].v)
      return
    }
    // Prst je na piluli: podigni je i zapamti gde je uhvaćena.
    dodir.current = { id: e.pointerId, x: e.clientX, odmak: x - sredina.get(), vuce: false }
    drzi.current = true
    digni()
  }

  function naPomeraj(e: PointerEvent<HTMLDivElement>) {
    const d = dodir.current
    if (!d || !mere || e.pointerId !== d.id) return
    if (!d.vuce) {
      if (Math.abs(e.clientX - d.x) < POMAK_ZA_PREVLACENJE) return
      d.vuce = true
      // Bez skoka: prevlačenje počinje odavde, a ne sa mesta prvog dodira.
      d.odmak += e.clientX - d.x
      preskociKlik.current = true
      e.currentTarget.setPointerCapture(e.pointerId)
      sredina.stop()
    }
    const x = e.clientX - e.currentTarget.getBoundingClientRect().left - 1 - d.odmak
    const prva = mere.dugmad[0], zadnja = mere.dugmad[mere.dugmad.length - 1]
    const u = ogranici(x, prva.sredina, zadnja.sredina)
    sredina.set(popusti(x, mere.dugmad, 24))
    // Širina prelazi sa jednog dugmeta na drugo kako se pilula pomera.
    const j = Math.max(0, mere.dugmad.findLastIndex(m => m.sredina <= u))
    const a = mere.dugmad[j], b = mere.dugmad[j + 1] ?? a
    const udeo = b === a ? 0 : (u - a.sredina) / (b.sredina - a.sredina)
    sirina.set(a.sirina + (b.sirina - a.sirina) * udeo)
  }

  function naPustanje(e: PointerEvent<HTMLDivElement>) {
    setPritisnuto(null)
    const d = dodir.current
    if (!d || !mere || e.pointerId !== d.id) return
    dodir.current = null
    drzi.current = false
    if (!d.vuce) { spusti(); return }
    // Trzaj prstom se računa: bira se dugme najbliže mestu gde bi pilula stala.
    const trzaj = brzina.get()
    const stala = sredina.get() + ogranici(trzaj, -1500, 1500) * 0.06
    let najblize = 0
    mere.dugmad.forEach((m, i) => {
      if (Math.abs(m.sredina - stala) < Math.abs(mere.dugmad[najblize].sredina - stala)) najblize = i
    })
    izaberi(najblize, ogranici(trzaj, -600, 600) / usporenje)
    // Klik koji pregledač pošalje posle prevlačenja stiže odmah; sledeći je pravi.
    setTimeout(() => { preskociKlik.current = false }, 0)
  }

  /* ---------- Oblik iz sredine, dizanja i brzine ---------- */

  const oblik = () => {
    const s = mere ? popusti(sredina.get(), mere.dugmad, 8) : 0, osnovna = sirina.get(), d = dizanje.get()
    const zalet = bezPokreta ? 0 : Math.min(1, Math.abs(brzina.get() * usporenje) / 900)
    const w = Math.max(0, osnovna + 16 * d + 14 * zalet)
    const h = (mere?.visina ?? 0) + 9 * d - 3 * zalet
    const staklo = ogranici(d, 0, 1)
    return {
      w, h, staklo,
      x: s - w / 2,
      y: (mere?.vrh ?? 0) + ((mere?.visina ?? 0) - h) / 2,
      rub: RUB * staklo,
      uvecanje: 1 + 0.1 * d,
    }
  }

  const x = useTransform(() => oblik().x)
  const y = useTransform(() => oblik().y)
  const w = useTransform(() => oblik().w)
  const h = useTransform(() => oblik().h)
  const rub = useTransform(() => oblik().rub)
  const staklo = useTransform(() => oblik().staklo)
  const podloga = useTransform(() => 1 - 0.86 * oblik().staklo)

  // Rupa u osnovnim natpisima: veliki pravougaonik minus pilula (evenodd).
  const rupa = useTransform(() => {
    const o = oblik(), r = Math.min(o.w, o.h) / 2
    const pilula = `M${o.x + r} ${o.y}H${o.x + o.w - r}A${r} ${r} 0 0 1 ${o.x + o.w - r} ${o.y + o.h}H${o.x + r}A${r} ${r} 0 0 1 ${o.x + r} ${o.y}Z`
    return `path(evenodd, "M-60 -60H2000V200H-60Z${pilula}")`
  })

  // Tri isečka kopije: sredina uvećana oko centra, ivice okrenute kao u ogledalu.
  const visinski = (o: ReturnType<typeof oblik>) => o.h / 2 - o.uvecanje * (o.y + o.h / 2)
  const tSredina = useTransform(() => {
    const o = oblik()
    return `translate(${o.w / 2 - o.uvecanje * (o.x + o.w / 2) - o.rub}px, ${visinski(o)}px) scale(${o.uvecanje})`
  })
  const tLevo = useTransform(() => {
    const o = oblik(), od = o.x + o.w / 2 + (o.rub - o.w / 2) / o.uvecanje
    return `translate(${o.rub + od / SABIJANJE}px, ${visinski(o)}px) scale(${-1 / SABIJANJE}, ${o.uvecanje})`
  })
  const tDesno = useTransform(() => {
    const o = oblik(), od = o.x + o.w / 2 + (o.w / 2 - o.rub) / o.uvecanje
    return `translate(${od / SABIJANJE}px, ${visinski(o)}px) scale(${-1 / SABIJANJE}, ${o.uvecanje})`
  })

  const kopija = (transform: MotionValue<string>) => mere && (
    <Kopija opcije={opcije} transform={transform} sirina={mere.traka} visina={mere.visinaTrake} />
  )

  return (
    <div
      ref={trakaRef}
      role="group"
      aria-label={naziv}
      // pan-y: skrol strane i dalje radi, a pomeraj levo-desno stiže nama.
      className={`liquid-glass inline-flex touch-pan-y select-none rounded-full p-1 [-webkit-touch-callout:none] ${className}`}
      onPointerDown={naDodir}
      onPointerMove={naPomeraj}
      onPointerUp={naPustanje}
      onPointerCancel={naPustanje}
      onPointerLeave={() => setPritisnuto(null)}
      onClickCapture={e => {
        if (preskociKlik.current) { e.stopPropagation(); preskociKlik.current = false }
      }}
    >
      {/* Prava dugmad: dodir, tastatura i čitač ekrana. Natpis im je nevidljiv,
          jer ga crtaju slojevi ispod; do prvog merenja se vidi običan. */}
      {opcije.map((o, i) => (
        <button
          key={o.v}
          type="button"
          data-opcija=""
          aria-pressed={i === izabran}
          onClick={() => izaberi(i)}
          className={`no-hover-lift relative z-10 ${dugmeKlasa} outline-offset-2 focus-visible:outline-2 focus-visible:outline-[#024c7d] dark:focus-visible:outline-[#60c3ad]
            ${i === izabran ? IZABRANO : OBICNO} ${!mere && i === izabran ? 'bg-white shadow-sm dark:bg-gray-700' : ''}`}
        >
          <span className={`inline-flex items-center gap-1.5 ${mere ? 'opacity-0' : ''}`}><Natpis o={o} /></span>
        </button>
      ))}

      {mere && (
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <motion.div className={`absolute inset-0 flex p-1 ${OBICNO}`} style={{ clipPath: rupa }}>
            {opcije.map(o => (
              <span key={o.v} className={`${dugmeKlasa} shrink-0 transition-opacity duration-150 ${pritisnuto === o.v ? 'opacity-50' : ''}`}>
                <Natpis o={o} />
              </span>
            ))}
          </motion.div>

          <motion.div className="absolute left-0 top-0 rounded-full" style={{ x, y, width: w, height: h }}>
            <motion.div className="absolute inset-0 rounded-full bg-white shadow-sm dark:bg-gray-700" style={{ opacity: podloga }} />
            <motion.div className="staklo-senka absolute inset-0 rounded-full" style={{ opacity: staklo }} />
            <div className="absolute inset-0 overflow-hidden rounded-full">
              <motion.div className="absolute inset-y-0 overflow-hidden" style={{ left: rub, right: rub }}>{kopija(tSredina)}</motion.div>
              <motion.div className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: rub }}>{kopija(tLevo)}</motion.div>
              <motion.div className="absolute inset-y-0 right-0 overflow-hidden" style={{ width: rub }}>{kopija(tDesno)}</motion.div>
            </div>
            <motion.div className="staklo-ivica absolute inset-0 rounded-full" style={{ opacity: staklo }} />
          </motion.div>
        </div>
      )}
    </div>
  )
}
