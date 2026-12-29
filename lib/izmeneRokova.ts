// lib/izmeneRokova.ts
//
// Šta se promenilo u rokovima od kad ih je student poslednji put video, za žuti
// prozor na vrhu Rokova (isti kao "Raspored je izmenjen" na Rasporedu, v.
// lib/izmene). Telefon pamti otisak svakog roka onakav kakav ga je student
// video, pa server ne mora da čuva stare termine.
//
// Pamti se ceo rok (svi predmeti), a ne samo predmeti koje student prati: tako
// čekiranje novog predmeta ne izgleda kao izmena, a odčekiran predmet ne pravi
// prozor ni kad mu se termin promeni.

import type { RokData, RokEntry } from './types'
import { prviDatum } from './rokovi'

// Ključ roka u zapamćenom: isti naziv može da ima i ispit i kolokvijum.
export const kljucRoka = (r: Pick<RokData, 'rok' | 'tip'>) => `${r.tip}|${r.rok}`

export type VideniRokovi = Record<string, string[]>

const POLJA = 7

// Jedan termin kao string. Sale su sortirane, pa isti spisak u drugom
// redosledu nije izmena.
function terminUOtisak(e: RokEntry): string {
  return [e.subject, e.type ?? '', e.date, e.start, e.end, [...e.rooms].sort().join(','), e.note].join('|')
}

export function otisakRoka(entries: RokEntry[]): string[] {
  return [...new Set(entries.map(terminUOtisak))].sort()
}

// Otisak svih rokova, onako kako se pamti.
export function videniRokovi(rokovi: RokData[]): VideniRokovi {
  const out: VideniRokovi = {}
  for (const r of rokovi) out[kljucRoka(r)] = otisakRoka(r.entries)
  return out
}

// Jedan termin iz otiska, po poljima: prikaz sam bira šta od toga pokazuje.
export interface TerminRoka {
  datum: string
  start: string
  end: string
  sale: string[]
  note: string
}

export interface PromenaRoka {
  rok: string
  tip: RokData['tip']
  predmet: string
  vrsta: string // 'P' | 'U' kod ispita, '' kod kolokvijuma
  bilo: TerminRoka[] // termini kojih više nema
  sada: TerminRoka[] // novi termini
  ostaju: string[] // napomene termina istog ispita koji se nisu menjali (npr. "I smena")
}

function procitaj(s: string): (TerminRoka & { predmet: string; vrsta: string }) | null {
  const d = s.split('|')
  if (d.length !== POLJA) return null
  const [predmet, vrsta, datum, start, end, sale, note] = d
  return { predmet, vrsta, datum, start, end, sale: sale ? sale.split(',') : [], note }
}

// Promene u jednom roku, po predmetu i vrsti (pismeni/usmeni), samo za
// predmete koje student prati i samo za termine od danas: prošao ispit koji
// FON izbaci iz fajla nije vest.
export function promeneRoka(
  r: Pick<RokData, 'rok' | 'tip'>,
  stari: string[],
  novi: string[],
  prati: (predmet: string) => boolean,
  danas: string
): PromenaRoka[] {
  const pre = new Set(stari)
  const posle = new Set(novi)
  const grupe = new Map<string, PromenaRoka>()
  const vazi = (s: string) => {
    const t = procitaj(s)
    return t && t.datum >= danas && prati(t.predmet) ? t : null
  }
  const dodaj = (s: string, strana: 'bilo' | 'sada') => {
    const t = vazi(s)
    if (!t) return
    const { predmet, vrsta, ...termin } = t
    const k = `${predmet}|${vrsta}`
    if (!grupe.has(k)) grupe.set(k, { rok: r.rok, tip: r.tip, predmet, vrsta, bilo: [], sada: [], ostaju: [] })
    grupe.get(k)![strana].push(termin)
  }
  for (const s of stari) if (!posle.has(s)) dodaj(s, 'bilo')
  for (const s of novi) if (!pre.has(s)) dodaj(s, 'sada')
  for (const s of novi) {
    const t = pre.has(s) ? vazi(s) : null
    const g = t && grupe.get(`${t.predmet}|${t.vrsta}`)
    if (g) g.ostaju.push(t.note)
  }
  return [...grupe.values()].sort((a, b) => a.predmet.localeCompare(b.predmet, 'sr') || a.vrsta.localeCompare(b.vrsta))
}

export type OdlukaORokovima =
  | { tip: 'nista' }
  | { tip: 'zapamti'; videno: VideniRokovi }
  | { tip: 'baner'; promene: PromenaRoka[]; videno: VideniRokovi }

const isti = (a: string[], b: string[]) => a.length === b.length && a.every((s, i) => s === b[i])

// Šta Rokovi rade kad se otvore, poredeći sa onim što je student video:
// - prvi put (ništa zapamćeno): samo zapamti, nema sa čim da se poredi
// - isto kao ranije: ništa
// - nov rok ili rok koga više nema: zapamti tiho (za nov rok ide "Raspored ispita")
// - promene u predmetima koje prati: prozor, a pamti se tek kad ga zatvori
// - promene samo u predmetima koje ne prati: zapamti tiho
// `prati(r)` je null kad student još nije birao predmete: tada vidi sve
// predmete, pa bi prozor nabrajao ceo rok, i zato ga nema.
export function odlukaORokovima(
  ranije: VideniRokovi | null,
  rokovi: RokData[],
  prati: (r: RokData) => ((predmet: string) => boolean) | null,
  danas: string
): OdlukaORokovima {
  const videno = videniRokovi(rokovi)
  if (!ranije) return { tip: 'zapamti', videno }
  const kljucevi = Object.keys(videno)
  const nepromenjeno =
    kljucevi.length === Object.keys(ranije).length &&
    kljucevi.every(k => ranije[k] && isti(ranije[k], videno[k]))
  if (nepromenjeno) return { tip: 'nista' }
  const promene: PromenaRoka[] = []
  // Rokovi redom kako dolaze (po prvom terminu), kao u Listi, a ne kako su u fajlu.
  const prvi = (r: RokData) => prviDatum(r.entries) ?? ''
  for (const r of [...rokovi].sort((a, b) => prvi(a).localeCompare(prvi(b)))) {
    const stari = ranije[kljucRoka(r)]
    if (!stari) continue
    const p = prati(r)
    if (!p) continue
    promene.push(...promeneRoka(r, stari, videno[kljucRoka(r)], p, danas))
  }
  return promene.length > 0 ? { tip: 'baner', promene, videno } : { tip: 'zapamti', videno }
}

// Naslov prozora po tome šta se promenilo.
export function naslovIzmeneRokova(promene: PromenaRoka[]): string {
  const tipovi = new Set(promene.map(p => p.tip))
  if (tipovi.size > 1) return 'Rokovi su izmenjeni'
  return tipovi.has('kolokvijum') ? 'Kolokvijumi su izmenjeni' : 'Ispiti su izmenjeni'
}

// Promene po roku (redom kako ih daje odlukaORokovima), za spisak u prozoru.
export function poRoku(promene: PromenaRoka[]): { kljuc: string; rok: string; promene: PromenaRoka[] }[] {
  const out: { kljuc: string; rok: string; promene: PromenaRoka[] }[] = []
  for (const p of promene) {
    const kljuc = kljucRoka(p)
    const poslednji = out[out.length - 1]
    if (poslednji?.kljuc === kljuc) poslednji.promene.push(p)
    else out.push({ kljuc, rok: p.rok, promene: [p] })
  }
  return out
}

// --- Jednokratno: izmena januarskog i februarskog roka 22. 12. 2026. ---------
//
// Telefon počinje da pamti rokove tek kad ovo izađe, pa izmenu od 22. 12. ne bi
// video niko. Zato za tu izmenu postoji fajl sa ta dva roka kakvi su bili pre
// nje (public/data/rokovi-pre-22-12.json, iz git istorije pre 687fc35). Koristi
// se samo kad telefon još nema ništa zapamćeno, samo za rok koji je student
// prvi put video pre 22. 12. (app.rokFirstSeen, koji vodi baner prijave) i samo
// do 11. 1, kad januarski rok počinje. Posle toga fajl i ovaj deo mogu da se
// obrišu.
export const PRE_IZMENE = {
  url: '/data/rokovi-pre-22-12.json',
  izmenjeno: '2026-12-22',
  vaziDo: '2027-01-11',
}

// Da li uopšte vredi preuzeti fajl.
export const koristiPrethodne = (zapamceno: VideniRokovi | null, danas: string) =>
  !zapamceno && danas < PRE_IZMENE.vaziDo

// Šta je student "video" pre izmene: rokovi iz fajla koje je prvi put video pre
// izmene, a svi ostali onakvi kakvi su sada (da se ne jave kao izmena). null
// kad nijedan rok iz fajla ne važi za ovog studenta, pa se samo pamti.
export function pocetnoVideno(
  prethodni: RokData[] | null,
  rokovi: RokData[],
  prviPutVidjen: Record<string, string>,
  danas: string
): VideniRokovi | null {
  if (!Array.isArray(prethodni) || danas >= PRE_IZMENE.vaziDo) return null
  const videno = videniRokovi(rokovi)
  let iskorisceno = false
  for (const r of prethodni) {
    const k = kljucRoka(r)
    const vidjen = prviPutVidjen[r.rok]
    if (!(k in videno) || !vidjen || vidjen >= PRE_IZMENE.izmenjeno || !Array.isArray(r.entries)) continue
    videno[k] = otisakRoka(r.entries)
    iskorisceno = true
  }
  return iskorisceno ? videno : null
}
