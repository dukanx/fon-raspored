// Animacija logoa: krugovi u FON bojama se sklope u kalendar.
//
// Ovde je samo matematika, bez React-a i DOM-a: `stanje(t)` za dato vreme
// (u sekundama od početka) vraća kako svaki deo logoa izgleda u tom trenutku.
// Komponenta (components/IntroAnimacija.tsx) to u svakom kadru upiše u SVG, a
// isti kod koristi i test, pa se kadrovi mogu proveriti i bez browser-a.
//
// Kako krug postaje ivica: svaki od pet obojenih lukova ima svoj komad okvira
// kalendara (iste boje). Oba oblika se izdele na isti broj tačaka, pa tačka i
// na luku ide ka tački i na ivici. Pomera se u polarnim koordinatama oko
// centra kalendara (ugao i rastojanje odvojeno), a ne pravom linijom: zato luk
// ostaje zaobljen dok se širi i skuplja ka svojoj ivici, umesto da se na pola
// puta zgužva u mrlju.

// Koordinate su iste kao u public/logo.svg, pa je poslednji kadar tačno
// statičan logo i zamena na kraju se ne vidi.
export const VIEWBOX = '12.27 13.47 75.46 66.61'
export const GRUPA = 'translate(50 47.5) scale(1.12) translate(-50 -21.6)'
export const DEBLJINA = 2.6

// Centar tela kalendara (bez karika gore). Oko njega se vrte krugovi.
const CX = 50
const CY = 24.45

// Za centriranje: koliko je centar tela kalendara ispod centra viewBox-a, u
// udelu visine viewBox-a (karike gore čine kutiju višom od samog kalendara).
const [, VB_Y, , VB_H] = VIEWBOX.split(' ').map(Number)
export const POMAK_CENTRA = (47.5 + 1.12 * (CY - 21.6) - (VB_Y + VB_H / 2)) / VB_H

type Deo =
  | { linija: [number, number, number, number] }
  | { luk: [number, number, number, number] } // centar x, y, ugao od, do (stepeni)

type Ivica = {
  boja: string
  d: string // tačna putanja iz logo.svg, za poslednji kadar
  delovi: Deo[]
  r: number // poluprečnik kruga na početku
  raspon: number // koliko stepeni kruga je luk na početku
  okret: number // za koliko stepeni je krug zarotiran na početku
}

// Uglovi rastu u smeru kazaljke na satu (y osa ide nadole). Sve ivice idu u
// istom smeru oko centra, pa ni krugovi ne moraju da se okreću naopako.
export const IVICE: Ivica[] = [
  {
    boja: '#D771AE',
    d: 'M18.1 30 V11 A11 11 0 0 1 29.1 0 H35.43',
    delovi: [{ linija: [18.1, 30, 18.1, 11] }, { luk: [29.1, 11, 180, 270] }, { linija: [29.1, 0, 35.43, 0] }],
    r: 30, raspon: 250, okret: -150,
  },
  {
    boja: '#316D95',
    d: 'M44.43 0 H55.57',
    delovi: [{ linija: [44.43, 0, 55.57, 0] }],
    r: 10, raspon: 220, okret: 170,
  },
  {
    boja: '#FFD57E',
    d: 'M64.57 0 H70.9 A11 11 0 0 1 81.9 11 V15',
    delovi: [{ linija: [64.57, 0, 70.9, 0] }, { luk: [70.9, 11, 270, 360] }, { linija: [81.9, 11, 81.9, 15] }],
    r: 15, raspon: 200, okret: 140,
  },
  {
    boja: '#316D95',
    d: 'M81.9 21 V37.9 A11 11 0 0 1 70.9 48.9 H56',
    delovi: [{ linija: [81.9, 21, 81.9, 37.9] }, { luk: [70.9, 37.9, 0, 90] }, { linija: [70.9, 48.9, 56, 48.9] }],
    r: 20, raspon: 260, okret: -120,
  },
  {
    boja: '#78CCB9',
    d: 'M50 48.9 H29.1 A11 11 0 0 1 18.1 37.9 V34.9',
    delovi: [{ linija: [50, 48.9, 29.1, 48.9] }, { luk: [29.1, 37.9, 90, 180] }, { linija: [18.1, 37.9, 18.1, 34.9] }],
    r: 25, raspon: 240, okret: 110,
  },
]

export type Pravougaonik = { x: number; y: number; w: number; h: number; rx: number; boja: string }

// Karike na vrhu kalendara.
export const KARIKE: Pravougaonik[] = [
  { x: 38.03, y: -7, w: 3.8, h: 11, rx: 1.9, boja: '#316D95' },
  { x: 58.17, y: -7, w: 3.8, h: 11, rx: 1.9, boja: '#316D95' },
]

// Tanka linija između kolone sa satima i dana.
export const LINIJA: Pravougaonik = { x: 32.1, y: 8.5, w: 0.9, h: 33.9, rx: 0.45, boja: '#C5C9E3' }

// Kockice, red po red. `kol` i `red` određuju redosled pojavljivanja (dijagonalno).
export const KOCKICE: (Pravougaonik & { kol: number; red: number })[] = [
  [23.1, 9.5, 6, 8.5, 2, '#C5C9E3', 0, 0],
  [23.1, 21.2, 6, 8.5, 2, '#C5C9E3', 0, 1],
  [23.1, 32.9, 6, 8.5, 2, '#C5C9E3', 0, 2],
  [36, 9.5, 11.5, 8.5, 2.5, '#78CCB9', 1, 0],
  [50.7, 9.5, 11.5, 8.5, 2.5, '#316D95', 2, 0],
  [65.4, 9.5, 11.5, 8.5, 2.5, '#F69793', 3, 0],
  [36, 21.2, 11.5, 8.5, 2.5, '#FFD57E', 1, 1],
  [50.7, 21.2, 11.5, 8.5, 2.5, '#AAA5D1', 2, 1],
  [65.4, 21.2, 11.5, 8.5, 2.5, '#C5C9E3', 3, 1],
  [36, 32.9, 11.5, 8.5, 2.5, '#316D95', 1, 2],
  [50.7, 32.9, 11.5, 8.5, 2.5, '#F69793', 2, 2],
  [65.4, 32.9, 11.5, 8.5, 2.5, '#78CCB9', 3, 2],
].map(([x, y, w, h, rx, boja, kol, red]) => ({ x, y, w, h, rx, boja, kol, red }) as Pravougaonik & { kol: number; red: number })

// ---- Vremenska linija (sekunde) ----
const CRTANJE = 0.4 // krugovi se iscrtaju (potez pera)
const CRTANJE_RAZMAK = 0.05 // svaki sledeći krug kreće malo kasnije
const OKRET_DO = 0.9 // do tada se krugovi zaustave na svom mestu
const MORF_OD = 0.3
const MORF_DO = 0.9 // krugovi -> ivice kalendara
const KARIKE_OD = 0.8
const LINIJA_OD = 0.85
const KOCKICE_OD = 0.86
const KOCKICE_KORAK = 0.03
const POJAVA = 0.2 // koliko traje pojava jedne kockice ili karike
const UVECANJE = 1.1 // ceo znak je na početku malo veći

export const TRAJANJE = KOCKICE_OD + KOCKICE_KORAK * 5 + POJAVA // ~1,2 s

// ---- Pomoćne funkcije ----
const ogranici = (x: number) => Math.min(1, Math.max(0, x))
const deo = (t: number, od: number, traje: number) => ogranici((t - od) / traje)
const izlaz = (x: number) => 1 - (1 - x) ** 3 // brzo krene, polako stane
const uIzlaz = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2) // polako, brzo, polako
// Malo preleti pa se vrati (kockice "kliknu" na mesto).
const prelet = (x: number) => {
  const c = 1.4
  return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2
}
const rad = (stepeni: number) => (stepeni * Math.PI) / 180

// Ivica podeljena na N tačaka na jednakim razmacima (po dužini), u polarnim
// koordinatama oko centra: ugao (radijani, neprekidan) i rastojanje.
const TACAKA = 40

function tackeIvice(delovi: Deo[]) {
  // Prvo gusto, pa onda ravnomerno po dužini.
  const gusto: [number, number][] = []
  for (const d of delovi) {
    for (let i = 0; i <= 60; i++) {
      const k = i / 60
      if ('linija' in d) {
        const [x0, y0, x1, y1] = d.linija
        gusto.push([x0 + (x1 - x0) * k, y0 + (y1 - y0) * k])
      } else {
        const [cx, cy, a0, a1] = d.luk
        const a = rad(a0 + (a1 - a0) * k)
        gusto.push([cx + 11 * Math.cos(a), cy + 11 * Math.sin(a)])
      }
    }
  }
  const duzine = [0]
  for (let i = 1; i < gusto.length; i++) {
    duzine.push(duzine[i - 1] + Math.hypot(gusto[i][0] - gusto[i - 1][0], gusto[i][1] - gusto[i - 1][1]))
  }
  const ukupno = duzine[duzine.length - 1]
  const tacke: { ugao: number; r: number }[] = []
  let j = 0
  let prethodni = 0
  for (let i = 0; i < TACAKA; i++) {
    const cilj = (ukupno * i) / (TACAKA - 1)
    while (j < duzine.length - 2 && duzine[j + 1] < cilj) j++
    const k = duzine[j + 1] === duzine[j] ? 0 : (cilj - duzine[j]) / (duzine[j + 1] - duzine[j])
    const x = gusto[j][0] + (gusto[j + 1][0] - gusto[j][0]) * k
    const y = gusto[j][1] + (gusto[j + 1][1] - gusto[j][1]) * k
    let ugao = Math.atan2(y - CY, x - CX)
    // Neprekidan ugao: bez skoka sa +180° na -180°.
    if (i > 0) while (ugao - prethodni > Math.PI) ugao -= 2 * Math.PI
    if (i > 0) while (ugao - prethodni < -Math.PI) ugao += 2 * Math.PI
    prethodni = ugao
    tacke.push({ ugao, r: Math.hypot(x - CX, y - CY) })
  }
  return tacke
}

const TACKE = IVICE.map((iv) => tackeIvice(iv.delovi))
const SREDINE = TACKE.map((t) => (t[0].ugao + t[t.length - 1].ugao) / 2)

const broj = (x: number) => (Math.round(x * 100) / 100).toString()

function putanja(tacke: [number, number][]) {
  if (tacke.length < 2) return ''
  return 'M' + tacke.map(([x, y]) => `${broj(x)} ${broj(y)}`).join(' L')
}

export type Stanje = {
  uvecanje: number // ceo znak, oko centra kalendara
  ivice: string[] // putanje (atribut d), redom kao IVICE
  karike: { vidljivost: number; pomak: number }[]
  linija: { vidljivost: number; visina: number }
  kockice: { vidljivost: number; velicina: number }[]
}

export function stanje(t: number): Stanje {
  if (t >= TRAJANJE) return KRAJ

  const morf = uIzlaz(deo(t, MORF_OD, MORF_DO - MORF_OD))
  const okret = 1 - izlaz(deo(t, 0, OKRET_DO))

  const ivice = IVICE.map((iv, i) => {
    const nacrtano = izlaz(deo(t, i * CRTANJE_RAZMAK, CRTANJE))
    if (morf >= 1 && okret <= 0 && nacrtano >= 1) return iv.d
    const tacke = TACKE[i]
    const n = (TACAKA - 1) * nacrtano // koliko tačaka je iscrtano (sa delom poslednje)
    const xy: [number, number][] = []
    for (let k = 0; k <= Math.ceil(n); k++) {
      const s = Math.min(k, n) / (TACAKA - 1)
      // Tačka na krugu: luk je centriran na sredinu svoje ivice, zarotiran.
      const krugUgao = SREDINE[i] + rad((s - 0.5) * iv.raspon + iv.okret * okret)
      // Tačka na ivici (između dve susedne, ako je s između njih).
      const p = s * (TACAKA - 1)
      const a = tacke[Math.floor(p)]
      const b = tacke[Math.min(TACAKA - 1, Math.floor(p) + 1)]
      const f = p - Math.floor(p)
      const ivicaUgao = a.ugao + (b.ugao - a.ugao) * f
      const ivicaR = a.r + (b.r - a.r) * f
      const ugao = krugUgao + (ivicaUgao - krugUgao) * morf
      const r = iv.r + (ivicaR - iv.r) * morf
      xy.push([CX + r * Math.cos(ugao), CY + r * Math.sin(ugao)])
    }
    return putanja(xy)
  })

  const pojava = (od: number) => {
    const x = deo(t, od, POJAVA)
    return { vidljivost: ogranici(x / 0.6), oblik: x }
  }

  return {
    uvecanje: UVECANJE + (1 - UVECANJE) * izlaz(deo(t, 0, MORF_DO)),
    ivice,
    karike: KARIKE.map((_, i) => {
      const p = pojava(KARIKE_OD + i * 0.04)
      return { vidljivost: p.vidljivost, pomak: -5 * (1 - izlaz(p.oblik)) }
    }),
    linija: (() => {
      const p = pojava(LINIJA_OD)
      return { vidljivost: p.vidljivost, visina: izlaz(p.oblik) }
    })(),
    kockice: KOCKICE.map((k) => {
      const p = pojava(KOCKICE_OD + KOCKICE_KORAK * (k.kol + k.red))
      return { vidljivost: p.vidljivost, velicina: 0.4 + 0.6 * prelet(p.oblik) }
    }),
  }
}

// Gotov logo: tačno public/logo.svg.
export const KRAJ: Stanje = {
  uvecanje: 1,
  ivice: IVICE.map((iv) => iv.d),
  karike: KARIKE.map(() => ({ vidljivost: 1, pomak: 0 })),
  linija: { vidljivost: 1, visina: 1 },
  kockice: KOCKICE.map(() => ({ vidljivost: 1, velicina: 1 })),
}

// SVG transform koji skalira pravougaonik oko njegovog centra (i pomera ga).
export function oko(p: Pravougaonik, sx: number, sy = sx, dy = 0) {
  if (sx === 1 && sy === 1 && dy === 0) return ''
  const cx = p.x + p.w / 2
  const cy = p.y + p.h / 2
  return `translate(${broj(cx)} ${broj(cy + dy)}) scale(${broj(sx)} ${broj(sy)}) translate(${broj(-cx)} ${broj(-cy)})`
}

export function grupaOkoCentra(s: number) {
  if (s === 1) return ''
  return `translate(${CX} ${CY}) scale(${broj(s)}) translate(${-CX} ${-CY})`
}
