// lib/koraci.ts
//
// Dokle nov telefon stigne od početne do izabranih predmeta, da se vidi na kom
// koraku ljudi odustanu. Isto pravilo kao lib/statistika.ts: server dobija samo
// "+1 za taj korak", bez ID-a, a telefon pamti šta je već javio (localStorage),
// pa se svaki korak broji najviše jednom po telefonu, i kad se vrati drugog dana.
//
// Broje se samo telefoni koji prvi put uđu od kad ovo postoji (v. javiPosetu u
// lib/statistika.ts); ostali nemaju sačuvane korake i ovde se preskaču.
//
// Ovde je samo čista logika, jer je koristi i server. Slanje je u
// lib/statistikaEkrana.ts, zajedno sa ekranima, pa nema dodatnih zahteva.

// Redom kojim se prolaze. Ko stigne do jednog, prošao je i sve pre njega.
export const KORACI = [
  'dodir', // prvi dodir, klik ili taster na početnoj (botovi koji samo učitaju stranu ovo nemaju)
  'godina', // izabrana godina
  'podaci', // počeo da bira program ili da kuca prezime
  'predmeti', // grupa je nađena i vidi se spisak predmeta
  'gotovo', // potvrđen izbor predmeta
] as const

// Uz korake: šta se desilo sa traženjem grupe i ko je otišao preko tuđeg linka.
export const USPUT = [
  'bez-grupe', // prezime nije dalo nijednu grupu
  'bez-grupe-prosao', // od njih, ko je ipak stigao do predmeta
  'vise-grupa', // prezime daje više grupa, pa student bira
  'vise-grupa-prosao',
  'link', // uzeo tuđ podeljen raspored, a početnu nije ni dirao
  'link-sa-pocetne', // dodirnuo početnu, pa uzeo tuđ podeljen raspored
] as const

export type Korak = (typeof KORACI)[number]
export type Usput = (typeof USPUT)[number]
export type Belezi = Korak | 'bez-grupe' | 'vise-grupa' | 'link'

const redni = (k: string) => (KORACI as readonly string[]).indexOf(k)

// Šta novo treba javiti kad se desi `sta`, a telefon je već zabeležio `vec`.
export function noviKoraci(vec: readonly string[], sta: Belezi): (Korak | Usput)[] {
  // Izabrao je predmete ili uzeo tuđ raspored: više nije u ovom brojanju.
  if (vec.some(k => k === 'gotovo' || k.startsWith('link'))) return []
  // Tuđ raspored zaobilazi početnu, pa takav telefon nije odustao.
  if (sta === 'link') return [vec.includes('dodir') ? 'link-sa-pocetne' : 'link']

  const usput = sta === 'bez-grupe' || sta === 'vise-grupa'
  // Do predmeta je već stigao, pa se samo vratio da promeni podatke.
  if (usput && vec.includes('predmeti')) return []

  // Preskočen korak se dopuni (npr. grupa izabrana direktno, bez prezimena), da
  // brojevi od koraka do koraka mogu samo da opadaju.
  const out: (Korak | Usput)[] = [...KORACI.slice(0, redni(usput ? 'podaci' : sta) + 1)]
  if (usput) out.push(sta)
  if (redni(sta) >= redni('predmeti')) {
    if (vec.includes('bez-grupe')) out.push('bez-grupe-prosao')
    if (vec.includes('vise-grupa')) out.push('vise-grupa-prosao')
  }
  return out.filter(k => !vec.includes(k))
}

// Server: polja `korak:<x>` za ono što je stiglo, svako najviše jednom.
export function poljaKoraka(koraci: unknown): string[] {
  if (!Array.isArray(koraci)) return []
  return [...KORACI, ...USPUT].filter(k => koraci.includes(k)).map(k => `korak:${k}`)
}
