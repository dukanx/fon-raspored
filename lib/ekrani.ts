// lib/ekrani.ts
//
// Koliko se otvara koji ekran, koliko se na njemu ostaje i koliko se koriste
// izvoz, deljenje, notifikacije i link ka GitHub-u. Isto pravilo kao lib/statistika.ts: telefon
// šalje samo zbir (npr. "Rokovi u kalendaru: 3 otvaranja, 140 s"), bez ikakvog
// ID-a, a server (functions/api/stat.ts) to dodaje u brojeve za taj dan.
//
// Ovde je samo spisak i čista logika (bez React-a i browsera), jer ga koristi
// i server. Slanje je u lib/statistikaEkrana.ts.

import { poljaKoraka, type Korak, type Usput } from './koraci'

// Ekran je strana, a kod Rasporeda i Rokova i prikaz na njoj: prelaz sa
// liste na kalendar se broji kao otvaranje kalendara.
export const EKRANI = [
  'pocetna', // izbor godine i grupe (samo kad se zaista vidi, ne pri preusmerenju)
  'izborni', // izbor predmeta
  'raspored-sedmica',
  'raspored-lista',
  'rokovi-kalendar',
  'rokovi-lista',
  'preneseni',
  'deli', // otvoren tuđi podeljen raspored
] as const

export const RADNJE = [
  'izvoz-slika-raspored',
  'izvoz-kalendar-raspored',
  'izvoz-slika-rokovi',
  'izvoz-kalendar-rokovi',
  'deli-link', // "Podeli raspored"
  'notifikacije-meni', // otvoren prozor zvonca
  'povratna-info', // otvoren prozor za utisak ili grešku
  'github-link', // "Made by dukanx" u podnožju početne
  'ponuda-notifikacija', // instalirana aplikacija je sama ponudila notifikacije
  'ponuda-notifikacija-da', // uključene iz te ponude
  'ponuda-instalacija', // telefon u browseru: umesto toga korak za početni ekran
] as const

export type Ekran = (typeof EKRANI)[number]
export type Radnja = (typeof RADNJE)[number]

// Jedno neprekidno gledanje istog ekrana se računa najviše 30 minuta, da
// ostavljen otvoren tab na računaru ne pokvari prosek.
export const NAJDUZE_GLEDANJE_MS = 30 * 60 * 1000

// Šta se skupi dok je aplikacija otvorena i pošalje kad ode u pozadinu.
// u: ovaj telefon je ekran danas otvorio prvi put (za "koliko telefona").
export type Paket = {
  ekrani: Partial<Record<Ekran, { n: number; ms: number; u?: true }>>
  radnje: Partial<Record<Radnja, number>>
  // Dokle je nov telefon stigao (lib/koraci.ts); nema ga ako se ništa nije desilo.
  koraci?: (Korak | Usput)[]
}

export const prazanPaket = (): Paket => ({ ekrani: {}, radnje: {} })

export function prazan(p: Paket): boolean {
  return !Object.keys(p.ekrani).length && !Object.keys(p.radnje).length && !p.koraci?.length
}

// viđeniDanas: ekrani koje je ovaj telefon danas već javio.
export function otvoren(p: Paket, ekran: Ekran, videniDanas: readonly string[]): void {
  const e = (p.ekrani[ekran] ??= { n: 0, ms: 0 })
  e.n++
  if (!videniDanas.includes(ekran)) e.u = true
}

export function gledano(p: Paket, ekran: Ekran, ms: number): void {
  if (!(ms > 0)) return
  const e = (p.ekrani[ekran] ??= { n: 0, ms: 0 })
  e.ms += Math.min(ms, NAJDUZE_GLEDANJE_MS)
}

export function radnja(p: Paket, r: Radnja): void {
  p.radnje[r] = (p.radnje[r] ?? 0) + 1
}

// Telo zahteva: sekunde umesto milisekundi, i samo ono što nije nula.
export type TeloEkrana = {
  dogadjaj: 'ekrani'
  ekrani: Partial<Record<Ekran, { n: number; s: number; u?: true }>>
  radnje: Partial<Record<Radnja, number>>
  koraci?: (Korak | Usput)[]
}

export function teloZa(p: Paket): TeloEkrana {
  const ekrani: TeloEkrana['ekrani'] = {}
  for (const [k, v] of Object.entries(p.ekrani) as [Ekran, { n: number; ms: number; u?: true }][]) {
    const s = Math.round(v.ms / 1000)
    if (!v.n && !s) continue
    ekrani[k] = { n: v.n, s, ...(v.u ? { u: true } : {}) }
  }
  return { dogadjaj: 'ekrani', ekrani, radnje: { ...p.radnje }, ...(p.koraci?.length ? { koraci: p.koraci } : {}) }
}

// --- Server ----------------------------------------------------------------

// Gornje granice za jedan paket: više od ovoga ne može da se skupi pošteno
// (ruta je javna), a brojevi ostaju grubi ali ne mogu lako da se naduvaju.
const NAJVISE_OTVARANJA = 200
const NAJVISE_SEKUNDI = 6 * 3600
const NAJVISE_RADNJI = 50

const ceo = (v: unknown, max: number): number | null =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0 ? Math.min(v, max) : null

// Polja u `stat:<dan>` i koliko svako raste. Nepoznati ekrani i radnje se
// preskaču (stariji ili noviji telefon), a null znači da nema ničeg za upis.
//   ekran:<x>     otvaranja
//   telefona:<x>  telefona koji su ga danas otvorili
//   sekunde:<x>   ukupno vreme na njemu
//   radnja:<x>    koliko puta
//   korak:<x>     novih telefona koji su stigli do tog koraka (lib/koraci.ts)
export function uvecanjaZa(telo: unknown): Record<string, number> | null {
  const { dogadjaj, ekrani, radnje, koraci } = (telo ?? {}) as Record<string, unknown>
  if (dogadjaj !== 'ekrani') return null
  const out: Record<string, number> = {}
  const dodaj = (polje: string, v: number | null) => { if (v) out[polje] = v }
  if (ekrani && typeof ekrani === 'object') {
    for (const [k, v] of Object.entries(ekrani)) {
      if (!EKRANI.includes(k as Ekran) || !v || typeof v !== 'object') continue
      const { n, s, u } = v as Record<string, unknown>
      dodaj(`ekran:${k}`, ceo(n, NAJVISE_OTVARANJA))
      dodaj(`sekunde:${k}`, ceo(s, NAJVISE_SEKUNDI))
      if (u === true) out[`telefona:${k}`] = 1
    }
  }
  if (radnje && typeof radnje === 'object') {
    for (const [k, v] of Object.entries(radnje)) {
      if (RADNJE.includes(k as Radnja)) dodaj(`radnja:${k}`, ceo(v, NAJVISE_RADNJI))
    }
  }
  for (const polje of poljaKoraka(koraci)) out[polje] = 1
  return Object.keys(out).length ? out : null
}
