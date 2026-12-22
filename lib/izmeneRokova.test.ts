import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { readFileSync } from 'node:fs'
import {
  kljucRoka, otisakRoka, videniRokovi, promeneRoka, odlukaORokovima, opisPromeneRoka,
  naslovIzmeneRokova, poRoku, koristiPrethodne, pocetnoVideno, PRE_IZMENE,
  type OdlukaORokovima, type VideniRokovi,
} from './izmeneRokova'
import { brojPromena } from './izmene'
import { byGroup } from './storage'
import { postaviMemStorage, ukloniStorage } from './testStorage'
import type { RokData, RokEntry } from './types'

const DANAS = '2026-12-22'

const T = (subject: string, type: string | undefined, date: string, start: string, end: string, rooms: string[], note = ''): RokEntry =>
  ({ subject, type, date, start, end, rooms, note })

// Termini iz januarskog roka kakav je bio pre i posle FON-ove izmene 22. 12. 2026.
const PROG_STARO = [
  T('Programiranje 1 (NA)', 'P', '2027-01-20', '14:00', '15:15', ['11', '19', '40', '50', '60', '62'], 'I smena'),
  T('Programiranje 1 (NA)', 'P', '2027-01-20', '15:45', '17:00', ['11', '19', '40', '50', '60', '62'], 'II smena'),
]
const PROG_NOVO = [
  T('Programiranje 1 (NA)', 'P', '2027-01-14', '09:15', '10:30', ['06', '07', '19', '40', '50', '60', '61', '62'], 'I smena'),
  T('Programiranje 1 (NA)', 'P', '2027-01-14', '11:00', '12:15', ['06', '07', '19', '40', '50', '60', '61', '62'], 'II smena'),
]
const MAT_STARO = T('Matematika 3', 'U', '2027-01-21', '09:00', '14:30', ['Amfiteatar 2'])
const MAT_NOVO = T('Matematika 3', 'U', '2027-01-21', '08:00', '10:30', ['Amfiteatar 2'])
const MAT_PISMENI = T('Matematika 3', 'P', '2027-01-12', '08:00', '10:15', ['Amfiteatar 1'])
const EKO = T('Ekonomija', 'U', '2027-01-14', '11:00', '17:00', ['Amfiteatar 4'])
const MARKETING = T('Marketing', 'P', '2027-01-15', '10:00', '12:00', ['Amfiteatar 3'])

const rok = (entries: RokEntry[], ime = 'Januarski', tip: RokData['tip'] = 'ispit'): RokData =>
  ({ rok: ime, tip, entries, prijava_datumi: ['21.12.2026.', '24.12.2026.'] })

const januarStaro = rok([MAT_PISMENI, MAT_STARO, ...PROG_STARO, EKO, MARKETING])
const januarNovo = rok([MAT_PISMENI, MAT_NOVO, ...PROG_NOVO, EKO, MARKETING])

const MOJI = new Set(['Matematika 3', 'Programiranje 1 (NA)', 'Ekonomija'])
const moji = () => (p: string) => MOJI.has(p)

const opisi = (o: OdlukaORokovima) => (o.tip === 'baner' ? o.promene.map(opisPromeneRoka) : [])

describe('otisakRoka', () => {
  it('redosled termina i sala nije izmena', () => {
    const obrnuto = [...januarStaro.entries].reverse().map(e => ({ ...e, rooms: [...e.rooms].reverse() }))
    expect(otisakRoka(obrnuto)).toEqual(otisakRoka(januarStaro.entries))
  })

  it('isti termin dvaput se pamti jednom', () => {
    expect(otisakRoka([EKO, EKO])).toHaveLength(1)
  })

  it('ključ roka razlikuje ispit i kolokvijum istog naziva', () => {
    expect(kljucRoka(rok([], 'Januarski', 'ispit'))).not.toBe(kljucRoka(rok([], 'Januarski', 'kolokvijum')))
  })
})

describe('odlukaORokovima', () => {
  const ranije = videniRokovi([januarStaro])

  it('prvi put (ništa zapamćeno): samo zapamti, bez prozora', () => {
    const o = odlukaORokovima(null, [januarNovo], moji, DANAS)
    expect(o).toEqual({ tip: 'zapamti', videno: videniRokovi([januarNovo]) })
  })

  it('bez izmene: ništa', () => {
    expect(odlukaORokovima(ranije, [januarStaro], moji, DANAS)).toEqual({ tip: 'nista' })
  })

  it('isti termini u drugom redosledu: ništa', () => {
    const premesten = rok([...januarStaro.entries].reverse())
    expect(odlukaORokovima(ranije, [premesten], moji, DANAS)).toEqual({ tip: 'nista' })
  })

  it('promenjeni termini: prozor sa starim i novim, samo za predmete koje prati', () => {
    const o = odlukaORokovima(ranije, [januarNovo], moji, DANAS)
    expect(o.tip).toBe('baner')
    expect(opisi(o)).toEqual([
      'Matematika 3, usmeni: čet, 21. jan 09:00-14:30, Amfiteatar 2 → čet, 21. jan 08:00-10:30, Amfiteatar 2',
      'Programiranje 1 (NA), pismeni: sre, 20. jan 14:00-15:15, 6 sala (I smena); sre, 20. jan 15:45-17:00, 6 sala (II smena)'
        + ' → čet, 14. jan 09:15-10:30, 8 sala (I smena); čet, 14. jan 11:00-12:15, 8 sala (II smena)',
    ])
    // Pamti se ceo novi rok, ali tek kad student zatvori prozor.
    if (o.tip === 'baner') expect(o.videno).toEqual(videniRokovi([januarNovo]))
  })

  it('promenjena samo sala: i to je izmena', () => {
    const sala = rok([MAT_PISMENI, { ...MAT_STARO, rooms: ['Amfiteatar 1'] }, ...PROG_STARO, EKO, MARKETING])
    expect(opisi(odlukaORokovima(ranije, [sala], moji, DANAS))).toEqual([
      'Matematika 3, usmeni: čet, 21. jan 09:00-14:30, Amfiteatar 2 → čet, 21. jan 09:00-14:30, Amfiteatar 1',
    ])
  })

  it('dodat ispit predmetu koji prati: nov termin', () => {
    const dodat = T('Ekonomija', 'P', '2027-01-25', '09:00', '11:00', ['Amfiteatar 1'])
    const o = odlukaORokovima(ranije, [rok([...januarStaro.entries, dodat])], moji, DANAS)
    expect(opisi(o)).toEqual(['Ekonomija, pismeni: nov termin pon, 25. jan 09:00-11:00, Amfiteatar 1'])
  })

  it('uklonjen ispit predmetu koji prati: više nije u roku', () => {
    const bez = rok(januarStaro.entries.filter(e => e !== EKO))
    expect(opisi(odlukaORokovima(ranije, [bez], moji, DANAS)))
      .toEqual(['Ekonomija, usmeni: više nije u roku (čet, 14. jan 11:00-17:00, Amfiteatar 4)'])
  })

  it('promena samo u predmetu koji ne prati: zapamti tiho', () => {
    const marketing = rok([MAT_PISMENI, MAT_STARO, ...PROG_STARO, EKO, { ...MARKETING, date: '2027-01-16' }])
    expect(odlukaORokovima(ranije, [marketing], moji, DANAS)).toEqual({ tip: 'zapamti', videno: videniRokovi([marketing]) })
  })

  it('odčekiran predmet: njegova izmena ne pravi prozor', () => {
    const bezProgramiranja = () => (p: string) => p !== 'Programiranje 1 (NA)' && MOJI.has(p)
    const samoProg = rok([MAT_PISMENI, MAT_STARO, ...PROG_NOVO, EKO, MARKETING])
    expect(odlukaORokovima(ranije, [samoProg], bezProgramiranja, DANAS).tip).toBe('zapamti')
  })

  it('nov predmet u izboru nije izmena (pamti se ceo rok, ne samo izbor)', () => {
    const iMarketing = () => (p: string) => MOJI.has(p) || p === 'Marketing'
    expect(odlukaORokovima(ranije, [januarStaro], iMarketing, DANAS)).toEqual({ tip: 'nista' })
  })

  it('student još nije birao predmete: bez prozora, samo zapamti', () => {
    expect(odlukaORokovima(ranije, [januarNovo], () => null, DANAS))
      .toEqual({ tip: 'zapamti', videno: videniRokovi([januarNovo]) })
  })

  it('nov rok: zapamti tiho (za njega ide notifikacija o novom roku)', () => {
    const februar = rok([T('Matematika 3', 'U', '2027-02-11', '08:00', '10:30', ['Amfiteatar 2'])], 'Februarski')
    expect(odlukaORokovima(ranije, [januarStaro, februar], moji, DANAS))
      .toEqual({ tip: 'zapamti', videno: videniRokovi([januarStaro, februar]) })
  })

  it('rok koga više nema: zapamti tiho i zaboravi ga', () => {
    const februar = rok([T('Matematika 3', 'U', '2027-02-11', '08:00', '10:30', ['Amfiteatar 2'])], 'Februarski')
    const oba = videniRokovi([januarStaro, februar])
    const o = odlukaORokovima(oba, [januarStaro], moji, DANAS)
    expect(o).toEqual({ tip: 'zapamti', videno: videniRokovi([januarStaro]) })
  })

  it('prošli termini se ne javljaju', () => {
    const o = odlukaORokovima(ranije, [januarNovo], moji, '2027-01-22')
    expect(o.tip).toBe('zapamti')
  })

  it('termin pomeren iz prošlosti u budućnost javlja se kao nov', () => {
    const pre = rok([{ ...EKO, date: '2027-01-13' }])
    const posle = rok([{ ...EKO, date: '2027-01-20' }])
    const o = odlukaORokovima(videniRokovi([pre]), [posle], moji, '2027-01-15')
    expect(opisi(o)).toEqual(['Ekonomija, usmeni: nov termin sre, 20. jan 11:00-17:00, Amfiteatar 4'])
  })

  it('izmene u dva roka idu po roku, redom kako rokovi dolaze, ne kako su u fajlu', () => {
    const febStaro = rok([{ ...PROG_STARO[0], date: '2027-02-10' }], 'Februarski')
    const febNovo = rok([{ ...PROG_NOVO[0], date: '2027-02-04' }], 'Februarski')
    const o = odlukaORokovima(videniRokovi([febStaro, januarStaro]), [febNovo, januarNovo], moji, DANAS)
    expect(o.tip).toBe('baner')
    if (o.tip !== 'baner') return
    expect(poRoku(o.promene).map(g => [g.rok, g.promene.length])).toEqual([['Januarski', 2], ['Februarski', 1]])
    expect(naslovIzmeneRokova(o.promene)).toBe('Ispiti su izmenjeni')
  })
})

describe('kolokvijumi', () => {
  const k = (date: string) => rok([T('Ekonomija', undefined, date, '10:00', '11:30', ['Amfiteatar 1'])], 'Drugi zimski', 'kolokvijum')

  it('opis i naslov', () => {
    const o = odlukaORokovima(videniRokovi([k('2027-01-10')]), [k('2027-01-11')], moji, DANAS)
    expect(opisi(o)).toEqual(['Ekonomija, kolokvijum: ned, 10. jan 10:00-11:30, Amfiteatar 1 → pon, 11. jan 10:00-11:30, Amfiteatar 1'])
    if (o.tip === 'baner') expect(naslovIzmeneRokova(o.promene)).toBe('Kolokvijumi su izmenjeni')
  })

  it('ispit i kolokvijum zajedno: "Rokovi su izmenjeni"', () => {
    const o = odlukaORokovima(
      videniRokovi([januarStaro, k('2027-01-10')]), [januarNovo, k('2027-01-11')], moji, DANAS
    )
    if (o.tip !== 'baner') throw new Error(o.tip)
    expect(naslovIzmeneRokova(o.promene)).toBe('Rokovi su izmenjeni')
  })
})

describe('promeneRoka', () => {
  it('termin bez kraja i bez sale', () => {
    const p = promeneRoka(januarStaro, [], otisakRoka([T('Ekonomija', 'U', '2027-01-14', '11:00', '', [])]), () => true, DANAS)
    expect(p.map(opisPromeneRoka)).toEqual(['Ekonomija, usmeni: nov termin čet, 14. jan 11:00'])
  })

  it('do tri sale po imenu, više kao broj', () => {
    const tri = T('Ekonomija', 'U', '2027-01-14', '11:00', '12:00', ['3', '1', '2'])
    expect(promeneRoka(januarStaro, [], otisakRoka([tri]), () => true, DANAS).map(opisPromeneRoka))
      .toEqual(['Ekonomija, usmeni: nov termin čet, 14. jan 11:00-12:00, 1, 2, 3'])
  })

  it('nepoznat zapis u zapamćenom se preskače', () => {
    expect(promeneRoka(januarStaro, ['pokvaren|zapis'], [], () => true, DANAS)).toEqual([])
  })
})

// Kako to radi strana Rokovi (v. useEffect i zatvoriIzmene): prozor stoji dok
// ga student ne zatvori, a tek tada se pamti novo stanje.
describe('zatvaranje prozora na ✕', () => {
  beforeEach(postaviMemStorage)
  afterEach(ukloniStorage)

  function otvori(rokovi: RokData[]): { odluka: OdlukaORokovima; zatvori: () => void } {
    const viden = byGroup.videniRokovi('B1')
    const odluka = odlukaORokovima(viden.get(), rokovi, moji, DANAS)
    if (odluka.tip === 'zapamti') viden.set(odluka.videno)
    return { odluka, zatvori: () => { if (odluka.tip === 'baner') viden.set(odluka.videno) } }
  }

  it('prozor ostaje dok ga ne zatvori, posle ✕ ga nema do sledeće izmene', () => {
    expect(otvori([januarStaro]).odluka.tip).toBe('zapamti') // prvi put
    expect(otvori([januarStaro]).odluka.tip).toBe('nista')

    const prvo = otvori([januarNovo])
    expect(prvo.odluka.tip).toBe('baner')
    expect(otvori([januarNovo]).odluka.tip).toBe('baner') // nije zatvorio, opet je tu

    prvo.zatvori()
    expect(otvori([januarNovo]).odluka.tip).toBe('nista')
    expect(otvori([januarStaro]).odluka.tip).toBe('baner') // nova izmena, nov prozor
  })

  it('zapamćeno je po grupi', () => {
    otvori([januarStaro])
    expect(byGroup.videniRokovi('B1').get()).toEqual(videniRokovi([januarStaro]))
    expect(byGroup.videniRokovi('B2').get()).toBeNull()
  })

  it('zapamćeno je čist JSON (preživi čuvanje u localStorage)', () => {
    const v: VideniRokovi = videniRokovi([januarNovo])
    expect(JSON.parse(JSON.stringify(v))).toEqual(v)
  })
})

describe('jednokratno: izmena od 22. 12. (PRE_IZMENE)', () => {
  const kolok = rok([T('Ekonomija', undefined, '2026-12-29', '10:00', '11:30', ['Amfiteatar 1'])], 'Drugi zimski', 'kolokvijum')
  const febStaro = rok([{ ...PROG_STARO[0], date: '2027-02-10' }], 'Februarski')
  const febNovo = rok([{ ...PROG_NOVO[0], date: '2027-02-04' }], 'Februarski')
  const prethodni = [febStaro, januarStaro] // kao u fajlu: samo ta dva roka, stari termini
  const sada = [kolok, febNovo, januarNovo]
  const odluka = (ranije: VideniRokovi | null) => odlukaORokovima(ranije, sada, moji, DANAS)

  it('fajl se preuzima samo kad telefon nema ništa zapamćeno, i samo do 11. 1.', () => {
    expect(koristiPrethodne(null, DANAS)).toBe(true)
    expect(koristiPrethodne(null, '2027-01-10')).toBe(true)
    expect(koristiPrethodne(null, '2027-01-11')).toBe(false)
    expect(koristiPrethodne(videniRokovi(sada), DANAS)).toBe(false)
  })

  it('video oba roka pre 22. 12: prozor sa izmenama oba, kolokvijum nije izmena', () => {
    const ranije = pocetnoVideno(prethodni, sada, { Januarski: '2026-12-15', Februarski: '2026-12-15' }, DANAS)
    expect(ranije?.[kljucRoka(kolok)]).toEqual(otisakRoka(kolok.entries))
    const o = odluka(ranije)
    expect(o.tip).toBe('baner')
    if (o.tip !== 'baner') return
    expect(poRoku(o.promene).map(g => [g.rok, g.promene.length])).toEqual([['Januarski', 2], ['Februarski', 1]])
    // Posle ✕ se pamte novi termini, kao i inače.
    expect(o.videno).toEqual(videniRokovi(sada))
    expect(odlukaORokovima(o.videno, sada, moji, DANAS)).toEqual({ tip: 'nista' })
  })

  it('video samo januarski pre 22. 12: samo januarske izmene', () => {
    const o = odluka(pocetnoVideno(prethodni, sada, { Januarski: '2026-12-20', Februarski: '2026-12-22' }, DANAS))
    if (o.tip !== 'baner') throw new Error(o.tip)
    expect([...new Set(o.promene.map(p => p.rok))]).toEqual(['Januarski'])
  })

  it('prvi put video rokove 22. 12. ili kasnije: bez prozora, samo zapamti', () => {
    expect(pocetnoVideno(prethodni, sada, { Januarski: '2026-12-22', Februarski: '2026-12-23' }, DANAS)).toBeNull()
    expect(odluka(null)).toEqual({ tip: 'zapamti', videno: videniRokovi(sada) })
  })

  it('nikad nije video te rokove: bez prozora', () => {
    expect(pocetnoVideno(prethodni, sada, {}, DANAS)).toBeNull()
    expect(pocetnoVideno(prethodni, sada, { 'Drugi zimski': '2026-12-01' }, DANAS)).toBeNull()
  })

  it('od 11. 1. se fajl ne koristi', () => {
    expect(pocetnoVideno(prethodni, sada, { Januarski: '2026-12-15' }, '2027-01-11')).toBeNull()
  })

  it('fajl nije stigao ili je pokvaren: bez prozora', () => {
    expect(pocetnoVideno(null, sada, { Januarski: '2026-12-15' }, DANAS)).toBeNull()
    expect(pocetnoVideno({} as unknown as RokData[], sada, { Januarski: '2026-12-15' }, DANAS)).toBeNull()
    const bezTermina = [{ rok: 'Januarski', tip: 'ispit' }] as unknown as RokData[]
    expect(pocetnoVideno(bezTermina, sada, { Januarski: '2026-12-15' }, DANAS)).toBeNull()
  })

  it('rok iz fajla koga više nema u podacima se preskače', () => {
    expect(pocetnoVideno(prethodni, [kolok], { Januarski: '2026-12-15', Februarski: '2026-12-15' }, DANAS)).toBeNull()
  })

  it('predmet koji ne prati: zapamti tiho i sa fajlom', () => {
    const samoEkonomija = () => (p: string) => p === 'Ekonomija'
    const ranije = pocetnoVideno(prethodni, sada, { Januarski: '2026-12-15', Februarski: '2026-12-15' }, DANAS)
    expect(odlukaORokovima(ranije, sada, samoEkonomija, DANAS)).toEqual({ tip: 'zapamti', videno: videniRokovi(sada) })
  })

  it('fajl u repou: januarski i februarski ispitni rok, potpuni', () => {
    const fajl = JSON.parse(readFileSync(new URL(`../public${PRE_IZMENE.url}`, import.meta.url), 'utf-8')) as RokData[]
    expect(fajl.map(r => `${r.tip}|${r.rok}`).sort()).toEqual(['ispit|Februarski', 'ispit|Januarski'])
    for (const r of fajl) {
      expect(r.entries.length > 200).toBe(true)
      for (const e of r.entries) {
        expect(typeof e.subject === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.date) && Array.isArray(e.rooms)).toBe(true)
      }
    }
    // Termini koje je FON pomerio 22. 12. su u fajlu po starom.
    const jan = fajl.find(r => r.rok === 'Januarski')!
    expect(jan.entries.some(e => e.subject === 'Programiranje 1 (NA)' && e.date === '2027-01-20' && e.start === '14:00')).toBe(true)
  })
})

describe('brojPromena', () => {
  it.each([
    [1, '1 promena'], [2, '2 promene'], [4, '4 promene'], [5, '5 promena'], [11, '11 promena'],
    [12, '12 promena'], [14, '14 promena'], [21, '21 promena'], [22, '22 promene'], [112, '112 promena'],
  ] as [number, string][])('%i', (n, ocekivano) => {
    expect(brojPromena(n)).toBe(ocekivano)
  })
})
