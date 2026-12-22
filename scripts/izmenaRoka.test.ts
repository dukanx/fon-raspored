import { describe, it, expect } from 'vitest'
import { porukeONovimRokovima, porukeOIzmenamaRokova, porukaOIzmeniRoka } from './poruke.mjs'

// Notifikacija kad FON ponovo okači rok sa drugačijim terminima. Stavke dolaze
// iz pending_notify.json (check_fon.py: sta_javiti).

const rokovi = [
  { rok: 'Januarski', tip: 'ispit', prijava_datumi: ['22.12.2026.', '25.12.2026.'] },
  { rok: 'Prvi zimski kolokvijum 2026/27', tip: 'kolokvijum', prijava_datumi: ['05.11.2026.', '08.11.2026.'] },
]

const izmenaJan = (predmeti: string[], prijava = false) =>
  ({ rok: 'Januarski', tip: 'ispit', izmena: { predmeti, prijava } })

const jedna = (stavka: ReturnType<typeof izmenaJan>) => porukeOIzmenamaRokova([stavka], rokovi)[0]

describe('porukeOIzmenamaRokova', () => {
  it('izmenjen rok ne dobija poruku kao nov rok', () => {
    expect(porukeONovimRokovima([izmenaJan(['Marketing'])], rokovi)).toEqual([])
  })

  it('nov rok ne dobija poruku o izmeni', () => {
    expect(porukeOIzmenamaRokova([{ rok: 'Januarski', tip: 'ispit' }], rokovi)).toEqual([])
  })

  it('nov i izmenjen rok u istom prolazu: svaki svoju', () => {
    const stavke = [{ rok: 'Prvi zimski kolokvijum 2026/27', tip: 'kolokvijum' }, izmenaJan(['Marketing'])]
    expect(porukeONovimRokovima(stavke, rokovi).map(p => p.title)).toEqual(['Raspored kolokvijuma'])
    expect(porukeOIzmenamaRokova(stavke, rokovi).map((p: { title: string }) => p.title)).toEqual(['Izmenjen raspored ispita'])
  })

  it('naslov po tipu roka', () => {
    const kol = { rok: 'Prvi zimski kolokvijum 2026/27', tip: 'kolokvijum', izmena: { predmeti: ['Ekonomija'], prijava: false } }
    expect(porukeOIzmenamaRokova([kol], rokovi)[0].title).toBe('Izmenjen raspored kolokvijuma')
  })
})

describe('porukaOIzmeniRoka: ko dobija i šta piše', () => {
  const p = jedna(izmenaJan(['Marketing', 'Matematika 3']))

  it('student koji prati promenjen predmet dobija samo svoj predmet', () => {
    expect(porukaOIzmeniRoka(p.izmena, { rokPredmeti: ['Marketing', 'Ekonomija'] }))
      .toBe('Januarski. Izmenjen termin: Marketing.')
  })

  it('student koji ne prati nijedan promenjen predmet ne dobija ništa', () => {
    expect(porukaOIzmeniRoka(p.izmena, { rokPredmeti: ['Ekonomija'] })).toBeNull()
  })

  it('prazan spisak predmeta: ništa (student je izabrao, ali ne ove)', () => {
    expect(porukaOIzmeniRoka(p.izmena, { rokPredmeti: [] })).toBeNull()
  })

  it('pretplata bez spiska (stara aplikacija) dobija sve promenjene predmete', () => {
    expect(porukaOIzmeniRoka(p.izmena, { grupa: 'B1', predmeti: ['Ekonomija'] }))
      .toBe('Januarski. Izmenjeni termini: Marketing, Matematika 3.')
    expect(porukaOIzmeniRoka(p.izmena, {})).toBe('Januarski. Izmenjeni termini: Marketing, Matematika 3.')
  })

  it('predmet iz prošle godine se broji (zato je spisak sa Rokova, ne samo čekirani)', () => {
    expect(porukaOIzmeniRoka(p.izmena, { predmeti: ['Teorija verovatnoće'], rokPredmeti: ['Teorija verovatnoće', 'Matematika 3'] }))
      .toBe('Januarski. Izmenjen termin: Matematika 3.')
  })

  it('student koji prati više od tri promenjena: tri i "još N"', () => {
    const mnogo = jedna(izmenaJan(['A', 'B', 'C', 'D', 'E']))
    expect(porukaOIzmeniRoka(mnogo.izmena, { rokPredmeti: ['A', 'B', 'C', 'D', 'E'] }))
      .toBe('Januarski. Izmenjeni termini: A, B, C i još 2.')
  })

  it('stara pretplata i mnogo promenjenih: samo broj, ne nasumični predmeti po abecedi', () => {
    const mnogo = jedna(izmenaJan(['A', 'B', 'C', 'D', 'E']))
    expect(porukaOIzmeniRoka(mnogo.izmena, { predmeti: ['E'] }))
      .toBe('Januarski. Izmenjeni termini za 5 predmeta, proveri svoje.')
  })

  it('stara pretplata, mnogo promenjenih i nova prijava', () => {
    const mnogo = jedna(izmenaJan(['A', 'B', 'C', 'D'], true))
    expect(porukaOIzmeniRoka(mnogo.izmena, {}))
      .toBe('Januarski. Izmenjeni termini za 4 predmeta, proveri svoje. Nova prijava: 22-25. 12.')
  })

  it('promenjena prijava ide svima, i onima bez promenjenog predmeta', () => {
    const pr = jedna(izmenaJan(['Marketing'], true))
    expect(porukaOIzmeniRoka(pr.izmena, { rokPredmeti: ['Ekonomija'] }))
      .toBe('Januarski. Nova prijava: 22-25. 12.')
    expect(porukaOIzmeniRoka(pr.izmena, { rokPredmeti: ['Marketing'] }))
      .toBe('Januarski. Izmenjen termin: Marketing. Nova prijava: 22-25. 12.')
  })

  it('samo prijava, bez promenjenih predmeta', () => {
    expect(porukaOIzmeniRoka(jedna(izmenaJan([], true)).izmena, {})).toBe('Januarski. Nova prijava: 22-25. 12.')
  })

  it('poruka vodi na Rokove i ima svoj tag', () => {
    expect([p.url, p.tag]).toEqual(['/rokovi', 'rok-izmena-Januarski'])
  })
})
