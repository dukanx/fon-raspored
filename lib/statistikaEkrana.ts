// lib/statistikaEkrana.ts
//
// Slanje brojeva iz lib/ekrani.ts. Da ne bi usporavalo aplikaciju:
//   - dok se koristi, samo se sabira u memoriji (nijedan zahtev, ništa na
//     renderu osim jednog useEffect-a po ekranu);
//   - šalje se jednom, kad aplikacija ode u pozadinu ili se zatvori, preko
//     navigator.sendBeacon (browser ga šalje sam, bez čekanja odgovora).
// Samo u produkciji. Ako slanje ne uspe, ti brojevi se gube; statistika je
// gruba i to je u redu.

import { useEffect } from 'react'
import { app } from './storage'
import { danasBg } from './date'
import { noviKoraci, type Belezi } from './koraci'
import { prazanPaket, prazan, otvoren, gledano, radnja, teloZa, type Ekran, type Radnja } from './ekrani'

export type { Ekran, Radnja }

const ukljuceno = () => process.env.NODE_ENV === 'production' && typeof window !== 'undefined'

let paket = prazanPaket()
// Ekran koji je sad na ekranu i od kad se gleda (null dok je aplikacija u pozadini).
let tekuci: { ekran: Ekran; od: number | null } | null = null
let slusa = false

const sada = () => performance.now()
const vidljivo = () => document.visibilityState === 'visible'

function zaustaviSat() {
  if (tekuci?.od == null) return
  gledano(paket, tekuci.ekran, sada() - tekuci.od)
  tekuci.od = null
}

function videniDanas(): string[] {
  const v = app.statistikaEkrana.get()
  return v.dan === danasBg() ? v.ekrani : []
}

function posalji() {
  if (prazan(paket)) return
  const telo = teloZa(paket)
  const s = JSON.stringify(telo)
  if (typeof navigator.sendBeacon === 'function') {
    // false: browser ga nije primio u red (npr. pun), pa paket čeka sledeći put.
    if (!navigator.sendBeacon('/data/proba-bez-brojanja', s)) return
  } else {
    void fetch('/data/proba-bez-brojanja', { method: 'POST', body: s, keepalive: true }).catch(() => {})
  }
  const novi = Object.entries(telo.ekrani).filter(([, v]) => v.u).map(([k]) => k)
  if (novi.length) {
    app.statistikaEkrana.set({ dan: danasBg(), ekrani: [...new Set([...videniDanas(), ...novi])] })
  }
  if (telo.koraci) app.statistikaKoraci.set([...(app.statistikaKoraci.get() ?? []), ...telo.koraci])
  paket = prazanPaket()
}

function pocniSlusanje() {
  if (slusa) return
  slusa = true
  const uPozadinu = () => { zaustaviSat(); posalji() }
  document.addEventListener('visibilitychange', () => {
    if (!vidljivo()) uPozadinu()
    else if (tekuci) tekuci.od = sada()
  })
  // Neki browseri pri zatvaranju taba ne jave visibilitychange.
  window.addEventListener('pagehide', uPozadinu)
}

export function udjiNaEkran(ekran: Ekran) {
  if (!ukljuceno() || tekuci?.ekran === ekran) return
  pocniSlusanje()
  zaustaviSat()
  tekuci = { ekran, od: vidljivo() ? sada() : null }
  otvoren(paket, ekran, videniDanas())
}

export function izadjiSaEkrana(ekran: Ekran) {
  if (tekuci?.ekran !== ekran) return
  zaustaviSat()
  tekuci = null
}

export function zabeleziRadnju(r: Radnja) {
  if (!ukljuceno()) return
  pocniSlusanje()
  radnja(paket, r)
}

// Dokle je nov telefon stigao ka izabranim predmetima (lib/koraci.ts). null u
// storage-u: telefon od ranije, ne broji se. Kao i ekrani, čeka u paketu i
// pamti se kao javljeno tek kad se pošalje.
export function zabeleziKorak(sta: Belezi) {
  if (!ukljuceno()) return
  const javljeni = app.statistikaKoraci.get()
  if (!javljeni) return
  const novi = noviKoraci([...javljeni, ...(paket.koraci ?? [])], sta)
  if (!novi.length) return
  pocniSlusanje()
  paket.koraci = [...(paket.koraci ?? []), ...novi]
}

// Broji ekran dok je komponenta na ekranu. null: još se ne zna koji je
// (npr. prikaz pre nego što se pročita sačuvan izbor).
export function useEkran(ekran: Ekran | null) {
  useEffect(() => {
    if (!ekran) return
    udjiNaEkran(ekran)
    return () => izadjiSaEkrana(ekran)
  }, [ekran])
}
