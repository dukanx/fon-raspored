'use client'

import { useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform, useVelocity, type MotionValue } from 'motion/react'

// Podloga izabranog dugmeta koja se ponaša kao kap stakla: u mirovanju je
// obična pilula, a dok putuje ili dok je držiš podigne se, proširi i postane
// providna. Može i da se prevuče prstom. Koriste je prekidači u zaglavlju
// (StakleniPrekidac) i donji meni (BottomNav).
//
// Sve se računa iz dva broja, oba na opruzi:
//   sredina  gde je centar pilule (px od leve ivice)
//   dizanje  0 = leži kao obična pilula, 1 = podignuto staklo
// Širina, visina, providnost i ivica su formule od ta dva broja i brzine, pa se
// pokret prekida i okreće u svakom trenutku bez skoka.
//
// Safari ne ume da savije ono što je ISPOD elementa (SVG filter u
// backdrop-filter-u), pa se natpisi crtaju dvaput: osnovni sloj ima rupu u
// obliku pilule, a u piluli je kopija istih natpisa, malo uvećana. Uz levu i
// desnu ivicu kopija je okrenuta kao u ogledalu, što izgleda kao prelamanje.

type Mera = { sredina: number; sirina: number; visina: number }

const RUB = 8 // širina ogledalske trake uz ivicu
const SABIJANJE = 1.25 // koliko je slika u toj traci zbijena
const POMAK_ZA_PREVLACENJE = 6 // do ovoliko px je i dalje običan dodir

const ogranici = (n: number, od: number, do_: number) => Math.min(do_, Math.max(od, n))

// Preko kraja trake pilula popušta sve teže i nikad ne ode dalje od `najvise`.
function popusti(x: number, m: Mera[], najvise: number): number {
  const u = ogranici(x, m[0].sredina, m[m.length - 1].sredina)
  return u + ((x - u) * najvise) / (najvise + Math.abs(x - u))
}

export default function Staklo({ izabran, onIzbor, dugmad, natpisi, podlogaKlasa, rast, className, usporenje = 1, ...ostalo }: {
  izabran: number
  onIzbor: (i: number) => void
  /** Prava dugmad, svako sa `data-opcija` na delu koji pilula pokriva. Dok
   *  `spremno` nije tačno, sama crtaju svoj natpis i podlogu. */
  dugmad: (spremno: boolean, izaberi: (i: number) => void) => ReactNode
  /** Isti raspored kao `dugmad`, samo natpisi, u boji izabranog ili običnog. */
  natpisi: (izabrano: boolean, pritisnuto: number) => ReactNode
  /** Pilula u mirovanju. */
  podlogaKlasa: string
  /** Koliko podignuto staklo naraste, u px. */
  rast: { sirina: number; visina: number }
  className: string
  /** Koliko puta sporije ide pokret (samo za probnu stranu). */
  usporenje?: number
  role?: string
  'aria-label'?: string
}) {
  const bezPokreta = useReducedMotion()
  const okvirRef = useRef<HTMLDivElement>(null)
  const mere = useRef<Mera[]>([])
  const [spremno, setSpremno] = useState(false)
  const [pritisnuto, setPritisnuto] = useState(-1)

  const sredina = useMotionValue(0)
  const sirina = useMotionValue(0)
  const visina = useMotionValue(0)
  const dizanje = useMotionValue(0)
  const brzina = useVelocity(sredina)
  const okvirSirina = useMotionValue(0)
  const okvirVisina = useMotionValue(0)

  const cilj = useRef(-1)
  const drzi = useRef(false)
  // Dodir koji je u toku: gde je počeo i koliko je prst daleko od centra pilule.
  const dodir = useRef<{ id: number; x: number; odmak: number; vuce: boolean } | null>(null)
  const preskociKlik = useRef(false)

  const opruga = (stiffness: number, damping: number) =>
    ({ type: 'spring', stiffness: stiffness / usporenje ** 2, damping: damping / usporenje } as const)

  const digni = () => { if (!bezPokreta) animate(dizanje, 1, opruga(700, 42)) }
  const spusti = () => { animate(dizanje, 0, bezPokreta ? { duration: 0 } : opruga(420, 21)) }

  function postavi(i: number) {
    const m = mere.current[i]
    if (!m) return
    cilj.current = i
    sredina.jump(m.sredina)
    sirina.jump(m.sirina)
    visina.jump(m.visina)
  }

  function idiNa(i: number, pocetnaBrzina?: number) {
    const m = mere.current[i]
    if (!m) return
    if (bezPokreta) { postavi(i); return }
    cilj.current = i
    if (Math.abs(sredina.get() - m.sredina) > 1) digni()
    else if (!drzi.current) spusti()
    // Opruga kreće od trenutnog mesta i brzine, pa se prst i pokret nastavljaju.
    animate(sredina, m.sredina, { ...opruga(360, 31), ...(pocetnaBrzina !== undefined && { velocity: pocetnaBrzina }) })
    animate(sirina, m.sirina, { ...opruga(360, 34), velocity: 0 })
    animate(visina, m.visina, { ...opruga(360, 34), velocity: 0 })
  }

  // Staklo se spušta malo pre nego što stigne, pa se smirivanje vidi na mestu.
  useMotionValueEvent(sredina, 'change', x => {
    const m = mere.current[cilj.current]
    if (m && !drzi.current && dizanje.get() > 0 && Math.abs(x - m.sredina) < 5) spusti()
  })

  // Mere stvarnih dugmadi. Menjaju se kad se učita font, okrene telefon ili
  // skupi donji meni; tada pilula prati dugme, bez pokreta i bez React rendera.
  const premesti = useRef<() => void>(() => {})
  useLayoutEffect(() => {
    premesti.current = () => {
      if (cilj.current < 0) postavi(izabran)
      else if (drzi.current) return
      else if (sredina.isAnimating()) idiNa(cilj.current)
      else postavi(cilj.current)
    }
  })
  useLayoutEffect(() => {
    const okvir = okvirRef.current
    if (!okvir) return
    const delovi = [...okvir.querySelectorAll<HTMLElement>('[data-opcija]')]
    const izmeri = () => {
      const o = okvir.getBoundingClientRect()
      if (!o.width) return
      mere.current = delovi.map(d => {
        const r = d.getBoundingClientRect()
        return { sredina: r.left + r.width / 2 - o.left - okvir.clientLeft, sirina: r.width, visina: r.height }
      })
      okvirSirina.set(okvir.clientWidth)
      okvirVisina.set(okvir.clientHeight)
      premesti.current()
      setSpremno(true)
    }
    izmeri()
    const posmatrac = new ResizeObserver(izmeri)
    for (const el of [okvir, ...delovi]) posmatrac.observe(el)
    return () => posmatrac.disconnect()
  }, [okvirSirina, okvirVisina])

  useLayoutEffect(() => {
    if (cilj.current >= 0 && cilj.current !== izabran) idiNa(izabran)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- pokreće se samo na promenu izbora
  }, [izabran])

  function izaberi(i: number) {
    // Pokret kreće odmah, ne čeka da se strana iscrta.
    idiNa(i)
    onIzbor(i)
  }

  function naDodir(e: PointerEvent<HTMLDivElement>) {
    const okvir = okvirRef.current
    if (!spremno || !okvir || e.button !== 0 || dodir.current) return
    preskociKlik.current = false
    const x = e.clientX - okvir.getBoundingClientRect().left - okvir.clientLeft
    if (Math.abs(x - sredina.get()) > sirina.get() / 2) {
      setPritisnuto(mere.current.findIndex(m => Math.abs(x - m.sredina) <= m.sirina / 2))
      return
    }
    // Prst je na piluli: podigni je i zapamti gde je uhvaćena.
    dodir.current = { id: e.pointerId, x: e.clientX, odmak: x - sredina.get(), vuce: false }
    drzi.current = true
    digni()
  }

  function naPomeraj(e: PointerEvent<HTMLDivElement>) {
    const d = dodir.current, m = mere.current, okvir = okvirRef.current
    if (!d || !okvir || e.pointerId !== d.id) return
    if (!d.vuce) {
      if (Math.abs(e.clientX - d.x) < POMAK_ZA_PREVLACENJE) return
      d.vuce = true
      // Bez skoka: prevlačenje počinje odavde, a ne sa mesta prvog dodira.
      d.odmak = e.clientX - okvir.getBoundingClientRect().left - okvir.clientLeft - sredina.get()
      preskociKlik.current = true
      okvir.setPointerCapture(e.pointerId)
      sredina.stop()
      sirina.stop()
      visina.stop()
    }
    const x = e.clientX - okvir.getBoundingClientRect().left - okvir.clientLeft - d.odmak
    sredina.set(popusti(x, m, 24))
    // Veličina prelazi sa jednog dugmeta na drugo kako se pilula pomera.
    const u = ogranici(x, m[0].sredina, m[m.length - 1].sredina)
    let j = 0
    while (j < m.length - 2 && m[j + 1].sredina <= u) j++
    const a = m[j], b = m[j + 1] ?? a
    const udeo = b === a ? 0 : (u - a.sredina) / (b.sredina - a.sredina)
    sirina.set(a.sirina + (b.sirina - a.sirina) * udeo)
    visina.set(a.visina + (b.visina - a.visina) * udeo)
  }

  function naPustanje(e: PointerEvent<HTMLDivElement>) {
    setPritisnuto(-1)
    const d = dodir.current
    if (!d || e.pointerId !== d.id) return
    dodir.current = null
    drzi.current = false
    if (!d.vuce) {
      if (!sredina.isAnimating()) spusti()
      return
    }
    // Trzaj prstom se računa: bira se dugme najbliže mestu gde bi pilula stala.
    const trzaj = brzina.get()
    const stala = sredina.get() + ogranici(trzaj, -1500, 1500) * 0.06
    let i = 0
    mere.current.forEach((m, k) => {
      if (Math.abs(m.sredina - stala) < Math.abs(mere.current[i].sredina - stala)) i = k
    })
    idiNa(i, ogranici(trzaj, -600, 600) / usporenje)
    if (i !== izabran) onIzbor(i)
    // Klik koji pregledač pošalje posle prevlačenja stiže odmah; sledeći je pravi.
    setTimeout(() => { preskociKlik.current = false }, 0)
  }

  /* ---------- Oblik iz sredine, dizanja i brzine ---------- */

  const oblik = () => {
    const sx = sredina.get(), osnovna = sirina.get(), osnovnaV = visina.get(), d = dizanje.get(), ov = okvirVisina.get()
    const zalet = bezPokreta ? 0 : Math.min(1, Math.abs(brzina.get() * usporenje) / 900)
    const m = mere.current
    const s = m.length ? popusti(sx, m, 8) : sx
    const w = Math.max(0, osnovna + rast.sirina * d + 14 * zalet)
    const h = Math.max(0, osnovnaV + rast.visina * d - 3 * zalet)
    const staklo = ogranici(d, 0, 1)
    return { w, h, staklo, x: s - w / 2, y: (ov - h) / 2, rub: RUB * staklo, uvecanje: 1 + 0.1 * d }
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

  const kopija = (transform: MotionValue<string>) => (
    <motion.div className="absolute left-0 top-0 origin-top-left" style={{ transform, width: okvirSirina, height: okvirVisina }}>
      {natpisi(true, -1)}
    </motion.div>
  )

  return (
    <div
      {...ostalo}
      ref={okvirRef}
      // pan-y: skrol strane i dalje radi, a pomeraj levo-desno stiže nama.
      className={`relative touch-pan-y select-none [-webkit-touch-callout:none] ${className}`}
      onPointerDown={naDodir}
      onPointerMove={naPomeraj}
      onPointerUp={naPustanje}
      onPointerCancel={naPustanje}
      onPointerLeave={() => setPritisnuto(-1)}
      onClickCapture={e => {
        if (preskociKlik.current) { e.stopPropagation(); preskociKlik.current = false }
      }}
    >
      {dugmad(spremno, izaberi)}

      {/* Slojevi iznad dugmadi ne hvataju dodir; čitač ekrana čita samo dugmad. */}
      <div aria-hidden className={`pointer-events-none absolute inset-0 ${spremno ? '' : 'hidden'}`}>
        <motion.div className="absolute inset-0" style={{ clipPath: rupa }}>{natpisi(false, pritisnuto)}</motion.div>
        <motion.div className="absolute left-0 top-0 rounded-full" style={{ x, y, width: w, height: h }}>
          <motion.div className={`absolute inset-0 rounded-full ${podlogaKlasa}`} style={{ opacity: podloga }} />
          <motion.div className="staklo-senka absolute inset-0 rounded-full" style={{ opacity: staklo }} />
          <div className="absolute inset-0 overflow-hidden rounded-full">
            <motion.div className="absolute inset-y-0 overflow-hidden" style={{ left: rub, right: rub }}>{kopija(tSredina)}</motion.div>
            <motion.div className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: rub }}>{kopija(tLevo)}</motion.div>
            <motion.div className="absolute inset-y-0 right-0 overflow-hidden" style={{ width: rub }}>{kopija(tDesno)}</motion.div>
          </div>
          <motion.div className="staklo-ivica absolute inset-0 rounded-full" style={{ opacity: staklo }} />
        </motion.div>
      </div>
    </div>
  )
}
