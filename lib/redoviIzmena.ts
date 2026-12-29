// lib/redoviIzmena.ts
//
// Kako se izmene (lib/izmene, lib/izmeneRokova) čitaju u prozoru na vrhu
// Rasporeda i Rokova. Jedan red je jedna izmena: levo novi datum i vreme (ono
// što student treba da zapamti), desno predmet i samo ono staro što više ne
// važi. Zato pomeren dan i pomeranje od 15 minuta više ne izgledaju isto.
// Bez React-a, da može da se testira.

import type { DayOfWeek } from './types'
import type { Promena, TerminNastave } from './izmene'
import type { PromenaRoka, TerminRoka } from './izmeneRokova'
import { DAYS, DAY_SHORT } from './schedule'
import { formatDateSr, getDaySr } from './date'

// Red u levoj koloni; `novo` je ono što se promenilo, pa je istaknuto.
export interface Deo {
  tekst: string
  novo: boolean
}

// dan: pomereno na drugi dan; isti: isti dan, a drugo vreme ili sala;
// novo: termin kog nije bilo; nema: termin kog više nema.
export type VrstaReda = 'dan' | 'novo' | 'nema' | 'isti'

type StaSeMenja = 'vreme' | 'sala' | 'smena' | 'napomena'

export interface RedIzmene {
  kljuc: string
  vrsta: VrstaReda
  predmet: string
  sta: string // "pismeni", "vežbe", "pismeni, II smena"
  levo: Deo[]
  staro: string // prazno kad nema šta da se poredi (nov ili uklonjen termin)
  menja: StaSeMenja[] // samo za vrstu "isti"
}

export interface SekcijaIzmena {
  vrsta: VrstaReda
  naslov: string
  redovi: RedIzmene[]
}

const jedinstveno = (niz: string[]) => [...new Set(niz)]
const spoji = (niz: string[]) =>
  niz.length < 2 ? niz.join('') : `${niz.slice(0, -1).join(', ')} i ${niz[niz.length - 1]}`

// "sala 6", "sale 4 i 5", "Amfiteatar 2", "8 sala"
export function opisSala(sale: string[]): string {
  if (sale.length === 0) return 'bez sale'
  if (sale.length > 3) return `${sale.length} sala`
  if (sale.every(s => /^\d+$/.test(s))) return `${sale.length > 1 ? 'sale' : 'sala'} ${spoji(sale)}`
  return spoji(sale)
}

// Stare i nove sale. Kad obe strane imaju mnogo sala, broj bi bio isti
// ("8 sala" i "8 sala"), pa se kaže samo da su druge.
function parSala(bilo: string[], sada: string[]): { novo: string; staro: string } {
  const [novo, staro] = [opisSala(sada), opisSala(bilo)]
  return novo === staro ? { novo: 'druge sale', staro: '' } : { novo, staro }
}

// ---- Rokovi ----

const VRSTA_ISPITA: Record<string, string> = { P: 'pismeni', U: 'usmeni' }
const jeSmena = (note: string) => /^[IVX]+ smena$/.test(note)

const datumi = (t: TerminRoka[]) => jedinstveno(t.map(x => x.datum)).sort()
const opisDatuma = (t: TerminRoka[]) => spoji(datumi(t).map(d => `${getDaySr(d)}, ${formatDateSr(d)}`))
const poceci = (t: TerminRoka[]) => jedinstveno(t.map(x => x.start)).sort()
const saleTermina = (t: TerminRoka[]) => jedinstveno(t.flatMap(x => x.sale)).sort()

// Smene istog dana su jedan red ("13:30 i 15:45"); od tri nadalje početak prve.
function opisPocetaka(t: TerminRoka[]): string {
  const p = poceci(t)
  return p.length > 2 ? `od ${p[0]}` : spoji(p)
}
const saKrajem = (t: TerminRoka[]) =>
  spoji([...t].sort((a, b) => a.start.localeCompare(b.start)).map(x => (x.end ? `${x.start}-${x.end}` : x.start)))

// Termini jednog ispita koji idu u jedan red. `deo`: ispit ima i druge redove,
// pa treba reći na koju smenu se ovaj odnosi.
interface Par {
  bilo: TerminRoka[]
  sada: TerminRoka[]
  deo: boolean
}

// Po danima, kad ispit traje više dana: isti dan sa istim danom, a ostali
// redom. Kad se broj dana promeni, uz svaki novi dan stoje svi stari.
function poDanima({ bilo, sada, deo }: Par): Par[] {
  const [stari, novi] = [datumi(bilo), datumi(sada)]
  if (stari.length < 2 && novi.length < 2) return [{ bilo, sada, deo }]
  const na = (t: TerminRoka[], dani: string[]) => t.filter(x => dani.includes(x.datum))
  const isti = novi.filter(d => stari.includes(d))
  const pre = stari.filter(d => !isti.includes(d))
  const posle = novi.filter(d => !isti.includes(d))
  const par = (b: string[], s: string[]): Par => ({ bilo: na(bilo, b), sada: na(sada, s), deo: true })
  const ostali = posle.length === 0 ? (pre.length ? [par(pre, [])] : [])
    : posle.length === 1 ? [par(pre, posle)]
    : posle.map((d, i) => par(pre.length === posle.length ? [pre[i]] : pre, [d]))
  return [...isti.map(d => par([d], [d])), ...ostali]
}

// Smene su jedan ispit, a napomene ("odbrana sem.") zaseban događaj sa svojim
// datumom.
function parovi(p: PromenaRoka): Par[] {
  const m = new Map<string, Par>()
  for (const strana of ['bilo', 'sada'] as const) {
    for (const t of p[strana]) {
      const k = jeSmena(t.note) ? '' : t.note
      if (!m.has(k)) m.set(k, { bilo: [], sada: [], deo: p.ostaju.some(n => !n || jeSmena(n)) })
      m.get(k)![strana].push(t)
    }
  }
  const svi = [...m.values()]
  // Ista stvar kojoj je FON promenio i napomenu: jedan bez para na svakoj strani.
  const samoBilo = svi.filter(x => !x.sada.length)
  const samoSada = svi.filter(x => !x.bilo.length)
  const upareni = samoBilo.length === 1 && samoSada.length === 1
    ? [...svi.filter(x => x.bilo.length && x.sada.length), { ...samoSada[0], bilo: samoBilo[0].bilo }]
    : svi
  return upareni.flatMap(poDanima)
}

function redRoka(p: PromenaRoka, { bilo, sada, deo }: Par, i: number): RedIzmene {
  const termini = sada.length ? sada : bilo
  const napomene = jedinstveno(termini.map(t => t.note).filter(Boolean))
  const napomena = spoji(napomene.filter(n => !jeSmena(n) || deo))
  const vrstaIspita = p.tip === 'kolokvijum' ? 'kolokvijum' : VRSTA_ISPITA[p.vrsta] ?? ''
  const osnovno = {
    kljuc: `${p.tip}|${p.rok}|${p.predmet}|${p.vrsta}|${i}`,
    predmet: p.predmet,
    sta: [vrstaIspita, napomena].filter(Boolean).join(', '),
    menja: [],
  }
  const dan = opisDatuma(termini)
  const vreme = opisPocetaka(termini)
  if (!sada.length) {
    return { ...osnovno, vrsta: 'nema', levo: [{ tekst: dan, novo: false }, { tekst: vreme, novo: false }], staro: '' }
  }
  if (!bilo.length) {
    return { ...osnovno, vrsta: 'novo', levo: [{ tekst: dan, novo: true }, { tekst: vreme, novo: false }], staro: '' }
  }
  if (datumi(bilo).join() !== datumi(sada).join()) {
    return {
      ...osnovno, vrsta: 'dan', staro: opisDatuma(bilo),
      levo: [{ tekst: dan, novo: true }, { tekst: vreme, novo: false }],
    }
  }
  // Isti dan: samo ono što se stvarno promenilo.
  const drugoVreme = saKrajem(bilo) !== saKrajem(sada)
  const drugiPocetak = poceci(bilo).join() !== poceci(sada).join()
  // Kad je vreme isto, poredi se termin po termin: smene mogu i da zamene sale
  // ili oznake, a da spisak svih sala i oznaka ostane isti.
  const poPocetku = (t: TerminRoka[], sta: (x: TerminRoka) => string) => t.map(x => `${x.start} ${sta(x)}`).sort().join('|')
  const drugaSala = drugoVreme
    ? saleTermina(bilo).join() !== saleTermina(sada).join()
    : poPocetku(bilo, x => x.sale.join()) !== poPocetku(sada, x => x.sale.join())
  const drugaOznaka = !drugoVreme && poPocetku(bilo, x => x.note) !== poPocetku(sada, x => x.note)
  const oznake = (t: TerminRoka[]) =>
    spoji([...t].sort((x, y) => x.start.localeCompare(y.start)).map(x => x.note || 'bez oznake'))
  const jeSmenaIzmena = [...bilo, ...sada].every(t => !t.note || jeSmena(t.note))
  const sale = parSala(saleTermina(bilo), saleTermina(sada))
  const opis = (t: TerminRoka[]) => (drugiPocetak ? opisPocetaka(t) : saKrajem(t))
  return {
    ...osnovno,
    // Nova oznaka je levo, među onim što se promenilo.
    sta: drugaOznaka ? vrstaIspita : osnovno.sta,
    vrsta: 'isti',
    levo: [
      { tekst: dan, novo: false },
      { tekst: drugoVreme ? opis(sada) : vreme, novo: drugoVreme },
      ...(drugaSala ? [{ tekst: sale.novo, novo: true }] : []),
      ...(drugaOznaka ? [{ tekst: oznake(sada), novo: true }] : []),
    ],
    staro: [drugoVreme ? opis(bilo) : '', drugaSala ? sale.staro : '', drugaOznaka ? oznake(bilo) : ''].filter(Boolean).join(', '),
    menja: [
      ...(drugoVreme ? ['vreme' as const] : []),
      ...(drugaSala ? ['sala' as const] : []),
      ...(drugaOznaka ? [jeSmenaIzmena ? 'smena' as const : 'napomena' as const] : []),
    ],
  }
}

export function redoviRokova(promene: PromenaRoka[]): RedIzmene[] {
  return promene
    .flatMap(p => parovi(p).map((par, i) => ({
      red: redRoka(p, par, i),
      kad: (par.sada.length ? par.sada : par.bilo).map(t => `${t.datum} ${t.start}`).sort()[0],
    })))
    .sort((a, b) => a.kad.localeCompare(b.kad) || a.red.predmet.localeCompare(b.red.predmet, 'sr'))
    .map(x => x.red)
}

// ---- Raspored nastave ----

const redniBroj = (d: DayOfWeek) => DAYS.indexOf(d)
const opisSlota = (t: TerminNastave) => `${DAY_SHORT[t.dan] ?? t.dan} ${t.start}`

// Stari i novi termin istog predmeta: prvo oni u isto vreme (druga sala), pa
// isti dan, pa redom.
function paroviNastave(p: Promena): [TerminNastave | undefined, TerminNastave | undefined][] {
  const sada = [...p.sada]
  const nadjeni = new Map<TerminNastave, TerminNastave>()
  const pravila: ((a: TerminNastave, b: TerminNastave) => boolean)[] = [
    (a, b) => a.dan === b.dan && a.start === b.start,
    (a, b) => a.dan === b.dan,
    () => true,
  ]
  for (const pravilo of pravila) {
    for (const b of p.bilo) {
      if (nadjeni.has(b)) continue
      const i = sada.findIndex(s => pravilo(b, s))
      if (i >= 0) nadjeni.set(b, sada.splice(i, 1)[0])
    }
  }
  return [
    ...p.bilo.map(b => [b, nadjeni.get(b)] as [TerminNastave, TerminNastave | undefined]),
    ...sada.map(s => [undefined, s] as [undefined, TerminNastave]),
  ]
}

function redNastave(p: Promena, bilo: TerminNastave | undefined, sada: TerminNastave | undefined, i: number): RedIzmene {
  const osnovno = {
    kljuc: `${p.predmet}|${p.tip}|${i}`,
    predmet: p.predmet,
    sta: p.tip === 'P' ? 'predavanja' : 'vežbe',
    menja: [],
  }
  const t = (sada ?? bilo)!
  if (!bilo || !sada) {
    return {
      ...osnovno, vrsta: sada ? 'novo' : 'nema', staro: '',
      levo: [{ tekst: opisSlota(t), novo: !!sada }, { tekst: opisSala(t.sale), novo: false }],
    }
  }
  const drugiDan = bilo.dan !== sada.dan
  const drugoVreme = drugiDan || bilo.start !== sada.start
  const drugaSala = bilo.sale.join() !== sada.sale.join()
  const sale = parSala(bilo.sale, sada.sale)
  return {
    ...osnovno,
    vrsta: drugiDan ? 'dan' : 'isti',
    levo: [
      { tekst: opisSlota(sada), novo: drugoVreme },
      { tekst: drugaSala ? sale.novo : opisSala(sada.sale), novo: drugaSala },
    ],
    staro: [drugoVreme ? opisSlota(bilo) : '', drugaSala ? sale.staro : ''].filter(Boolean).join(', '),
    menja: drugiDan ? [] : [...(drugoVreme ? ['vreme' as const] : []), ...(drugaSala ? ['sala' as const] : [])],
  }
}

export function redoviRasporeda(promene: Promena[]): RedIzmene[] {
  return promene
    .flatMap(p => paroviNastave(p).map(([bilo, sada], i) => ({ red: redNastave(p, bilo, sada, i), t: (sada ?? bilo)! })))
    .sort((a, b) => redniBroj(a.t.dan) - redniBroj(b.t.dan) || a.t.start.localeCompare(b.t.start))
    .map(x => x.red)
}

// ---- Zajedničko ----

const RED_SEKCIJA: VrstaReda[] = ['dan', 'novo', 'nema', 'isti']

const NAZIV_IZMENE: Record<StaSeMenja, [naslov: string, recenica: string]> = {
  vreme: ['drugo vreme', 'drugo vreme'],
  sala: ['druga sala', 'drugu salu'],
  smena: ['druga smena', 'drugu smenu'],
  napomena: ['druga napomena', 'drugu napomenu'],
}

// "drugo vreme", "druga sala", "drugo vreme ili sala"... (`oblik` 1 je za rečenicu)
function staSeMenja(redovi: RedIzmene[], oblik: 0 | 1): string {
  const sve = (Object.keys(NAZIV_IZMENE) as StaSeMenja[]).filter(m => redovi.some(r => r.menja.includes(m)))
  const delovi = sve.map((m, i) => (i === 0 ? NAZIV_IZMENE[m][oblik] : NAZIV_IZMENE[m][oblik].split(' ')[1]))
  return delovi.length < 2 ? delovi.join('') : `${delovi.slice(0, -1).join(', ')} ili ${delovi[delovi.length - 1]}`
}

// Redovi po težini: prvo ono što je na drugom danu, na kraju sitna pomeranja.
export function sekcijeIzmena(redovi: RedIzmene[]): SekcijaIzmena[] {
  const naslov = (vrsta: VrstaReda, r: RedIzmene[]) => ({
    dan: 'Pomereno na drugi dan',
    novo: 'Novi termini',
    nema: 'Izbačeni termini',
    isti: `Isti dan, ${staSeMenja(r, 0)}`,
  })[vrsta]
  return RED_SEKCIJA
    .map(vrsta => ({ vrsta, redovi: redovi.filter(r => r.vrsta === vrsta) }))
    .filter(s => s.redovi.length > 0)
    .map(s => ({ ...s, naslov: naslov(s.vrsta, s.redovi) }))
}

// Oblik uz broj: 1 (21, 31...), 2-4 (22...) ili 5 i više (i 11-14).
export function uzBroj(n: number, jedan: string, dva: string, pet: string): string {
  const [d, s] = [n % 10, n % 100]
  if (d === 1 && s !== 11) return `${n} ${jedan}`
  if (d >= 2 && d <= 4 && (s < 12 || s > 14)) return `${n} ${dva}`
  return `${n} ${pet}`
}

// Rečenica u zatvorenom prozoru, npr.
// "12 termina je pomereno na drugi dan, a 4 imaju samo drugo vreme."
export function sazetakIzmena(redovi: RedIzmene[]): string {
  const delovi = sekcijeIzmena(redovi).map(({ vrsta, redovi: r }) => {
    const n = r.length
    switch (vrsta) {
      case 'dan': return uzBroj(n, 'termin je pomeren', 'termina su pomerena', 'termina je pomereno') + ' na drugi dan'
      case 'novo': return uzBroj(n, 'termin je nov', 'termina su nova', 'termina je novo')
      case 'nema': return uzBroj(n, 'termin je izbačen', 'termina su izbačena', 'termina je izbačeno')
      case 'isti': return `${uzBroj(n, 'termin ima', 'termina imaju', 'termina ima')} samo ${staSeMenja(r, 1)}`
    }
  })
  // Reč "termin" samo u prvom delu; dalje je jasno na šta se broj odnosi.
  const kratko = delovi.map((d, i) => (i === 0 ? d : d.replace(/ termina? /, ' ')))
  return `${kratko.length < 2 ? kratko.join('') : `${kratko.slice(0, -1).join(', ')}, a ${kratko[kratko.length - 1]}`}.`
}
