// lib/statistika.ts
//
// Brojanje bez naloga i bez ličnih podataka: koliko telefona prvi put otvori
// aplikaciju, koliko njih izabere predmete (i da li već prvog dana), koliko se
// vrati drugog dana i koliko uključi notifikacije. Server (functions/api/stat.ts)
// samo sabira brojeve po danu; ne dobija nikakav ID, pa se iz brojeva ne vidi ko
// je ko. Šta je već javljeno pamti telefon (localStorage), kao grupu i predmete.
//
// Ograničenje: Safari na iPhone-u briše localStorage sajta posle oko 7 dana bez
// posete (osim kad je aplikacija dodata na početni ekran). Takav telefon se pri
// sledećem ulasku broji kao nov posetilac. Telefon koji već ima zapamćenu grupu
// (koristio je aplikaciju pre ovog brojanja) broji se kao "vratio se", sa
// kohortom "pre".

import { app, saved } from './storage'
import { danasBg } from './date'

export type Dogadjaj = 'novi' | 'vratio' | 'izabrao' | 'notifikacije'

export type StanjeStatistike = {
  // Dan prvog ulaska (YYYY-MM-DD), ili 'pre' za telefon koji je aplikaciju
  // koristio pre nego što je brojanje uvedeno.
  prvi: string | null
  // Poslednji dan za koji je javljena poseta, i ponedeljak njegove nedelje.
  poslednji: string | null
  nedelja?: string | null
  izabrao: boolean
  notifikacije: boolean
}

// prvaUNedelji: prvi povratak ovog telefona u tekućoj nedelji, da se po kohorti
// broje telefoni po nedelji, a ne posete.
export type Prijava = { dogadjaj: Dogadjaj; kohorta?: string; prvaUNedelji?: boolean; prviDan?: boolean }

// Ponedeljak nedelje u kojoj je dan (YYYY-MM-DD): kohorta za "vratio se".
export function nedeljaOd(dan: string): string {
  const d = new Date(`${dan}T12:00:00Z`)
  const odPonedeljka = (d.getUTCDay() + 6) % 7
  d.setUTCDate(d.getUTCDate() - odPonedeljka)
  return d.toISOString().slice(0, 10)
}

// Šta javiti pri otvaranju aplikacije. Najviše jedna poseta po danu.
export function posetaZaDanas(s: StanjeStatistike, danas: string, koristioRanije: boolean): Prijava | null {
  if (s.poslednji === danas) return null
  const prvaUNedelji = s.nedelja !== nedeljaOd(danas)
  if (!s.prvi) return koristioRanije ? { dogadjaj: 'vratio', kohorta: 'pre', prvaUNedelji: true } : { dogadjaj: 'novi' }
  if (s.prvi === danas) return null
  return { dogadjaj: 'vratio', kohorta: s.prvi === 'pre' ? 'pre' : nedeljaOd(s.prvi), prvaUNedelji }
}

// Prvi završen izbor predmeta na ovom telefonu. Telefon koji je predmete
// birao pre brojanja se ne broji, a ni telefon čija poseta još nije zabeležena
// (ne zna se da li je nov ili od pre brojanja).
export function izborPredmeta(s: StanjeStatistike, danas: string): Prijava | null {
  if (s.izabrao || !s.prvi || s.prvi === 'pre') return null
  return { dogadjaj: 'izabrao', prviDan: s.prvi === danas }
}

// Prvo uključivanje notifikacija na ovom telefonu.
export function ukljuceneNotifikacije(s: StanjeStatistike): Prijava | null {
  return s.notifikacije ? null : { dogadjaj: 'notifikacije' }
}

// --- Browser ---------------------------------------------------------------

function stanje(): StanjeStatistike {
  return app.statistika.get()
}

async function javi(p: Prijava): Promise<boolean> {
  try {
    const res = await fetch('/api/stat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(p),
      keepalive: true,
    })
    return res.ok
  } catch {
    return false
  }
}

// Poseta koja se upravo javlja. Izbor predmeta je čeka, da bi znao da li je
// telefon nov ili od pre brojanja.
let posetaUToku: Promise<void> | null = null

// Stanje se menja tek kad server primi prijavu, pa se poseta bez interneta
// javi pri sledećem otvaranju.
export function zabeleziPosetu(): Promise<void> {
  posetaUToku = javiPosetu()
  return posetaUToku
}

async function javiPosetu(): Promise<void> {
  if (process.env.NODE_ENV !== 'production') return
  const s = stanje()
  const danas = danasBg()
  const p = posetaZaDanas(s, danas, !!saved.group.get())
  if (!p) return
  if (!(await javi(p))) return
  const prvi = s.prvi ?? (p.kohorta === 'pre' ? 'pre' : danas)
  app.statistika.set({ ...stanje(), prvi, poslednji: danas, nedelja: nedeljaOd(danas) })
}

export async function zabeleziIzbor(): Promise<void> {
  if (process.env.NODE_ENV !== 'production') return
  await (posetaUToku ?? zabeleziPosetu())
  const p = izborPredmeta(stanje(), danasBg())
  if (p && (await javi(p))) app.statistika.set({ ...stanje(), izabrao: true })
}

export async function zabeleziNotifikacije(): Promise<void> {
  if (process.env.NODE_ENV !== 'production') return
  const p = ukljuceneNotifikacije(stanje())
  if (p && (await javi(p))) app.statistika.set({ ...stanje(), notifikacije: true })
}
