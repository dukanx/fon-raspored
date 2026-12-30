import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { aktivniRokovi, jedanPoPredmetu, prviDatum, napraviICS, odgovaraFilteru, opisVrste, predmetiStudenta, skolskaGodinaRoka, skriveniTermini, slovoVrste, type Termin } from './rokovi'
import { app, byGroup } from './storage'
import { postaviMemStorage, ukloniStorage } from './testStorage'
import type { RokData, RokEntry } from './types'

const T = (subject: string, date: string, start = '10:00'): RokEntry => ({
  subject, date, start, end: '11:40', rooms: ['308'], note: '',
})

const DANAS = '2026-11-01'
const ROKOVI: RokData[] = [
  { rok: 'Novembarski', tip: 'ispit', entries: [T('Matematika 2', '2026-11-20')] },
  { rok: 'Prva kolokvijumska nedelja', tip: 'kolokvijum', entries: [T('Ekonomija', '2026-11-16')] },
  { rok: 'Oktobarski', tip: 'ispit', entries: [T('Statistika', '2026-10-05')] },
]

describe('aktivniRokovi', () => {
  it('Sve: samo rokovi sa budućim terminima, po prvom sledećem terminu', () => {
    expect(aktivniRokovi(ROKOVI, 'sve', DANAS).map(r => r.rok)).toEqual(['Prva kolokvijumska nedelja', 'Novembarski'])
  })

  it('filter po vrsti', () => {
    expect(aktivniRokovi(ROKOVI, 'ispiti', DANAS).map(r => r.rok)).toEqual(['Novembarski'])
    expect(aktivniRokovi(ROKOVI, 'kolokvijumi', DANAS).map(r => r.rok)).toEqual(['Prva kolokvijumska nedelja'])
  })

  it('odgovaraFilteru', () => {
    expect(odgovaraFilteru('ispit', 'sve')).toBe(true)
    expect(odgovaraFilteru('kolokvijum', 'ispiti')).toBe(false)
  })
})

describe('opisVrste', () => {
  it('vrsta roka, kod ispita i pismeni ili usmeni, a sopstveni događaj po tipu', () => {
    expect(opisVrste({ ...T('Ekonomija', '2026-11-16'), tip: 'kolokvijum' })).toBe('Kolokvijum')
    expect(opisVrste({ ...T('Matematika 2', '2026-11-20'), type: 'U', tip: 'ispit' })).toBe('Usmeni ispit')
    expect(opisVrste({ ...T('Matematika 2', '2026-11-20'), tip: 'ispit' })).toBe('Ispit')
    expect(opisVrste({ ...T('OIKT', '2026-11-18'), type: 'Ostalo' })).toBe('Ostalo')
    expect(opisVrste(T('OIKT', '2026-11-18'))).toBe('')
  })
})

describe('napraviICS', () => {
  it('termini po datumu, opis po vrsti roka, sopstveni događaj bez vrste', () => {
    const termini: Termin[] = [
      { ...T('Matematika 2', '2026-11-20'), type: 'P', tip: 'ispit' },
      { ...T('Ekonomija', '2026-11-16'), tip: 'kolokvijum' },
      { ...T('Konsultacije, OIKT', '2026-11-18'), note: 'dogovor mejlom' },
    ]
    const ics = napraviICS(termini)
    const naslovi = ics.split('\r\n').filter(l => l.startsWith('SUMMARY:'))
    expect(naslovi).toEqual(['SUMMARY:Ekonomija', 'SUMMARY:Konsultacije\\, OIKT', 'SUMMARY:Matematika 2 [Pismeni]'])
    expect(ics).toContain('DESCRIPTION:Kolokvijum')
    expect(ics).toContain('DESCRIPTION:dogovor mejlom')
    expect(ics).toContain('DESCRIPTION:Ispit')
  })
})

describe('skriveniTermini', () => {
  beforeEach(postaviMemStorage)
  afterEach(ukloniStorage)

  it('spaja stare liste po tabu u jednu, bez duplikata i prošlih, i briše stare', () => {
    const [ispiti, kolokvijumi] = byGroup.rokHiddenStaro('C13')
    ispiti.set([T('Matematika 2', '2026-11-20'), T('Statistika', '2026-10-05')])
    kolokvijumi.set([T('Ekonomija', '2026-11-16'), T('Matematika 2', '2026-11-20')])

    expect(skriveniTermini('C13', DANAS).map(e => e.subject)).toEqual(['Matematika 2', 'Ekonomija'])
    expect(byGroup.rokHidden('C13').get()).toHaveLength(2)
    expect(ispiti.get()).toEqual([])
    expect(kolokvijumi.get()).toEqual([])
  })

  it('bez starih lista samo izbacuje prošle', () => {
    byGroup.rokHidden('C13').set([T('Ekonomija', '2026-11-16'), T('Statistika', '2026-10-05')])
    expect(skriveniTermini('C13', DANAS).map(e => e.subject)).toEqual(['Ekonomija'])
    expect(byGroup.rokHidden('C13').get()).toHaveLength(1)
  })
})

describe('skolskaGodinaRoka', () => {
  it('od novembra nova školska godina, od januara do oktobra ona od prošle jeseni', () => {
    expect(skolskaGodinaRoka([T('X', '2027-01-15'), T('Y', '2027-01-11')])).toBe(2026)
    expect(skolskaGodinaRoka([T('X', '2027-02-05')])).toBe(2026)
    expect(skolskaGodinaRoka([T('X', '2026-11-21')])).toBe(2026)
    expect(skolskaGodinaRoka([T('X', '2026-12-25')])).toBe(2026)
    expect(skolskaGodinaRoka([T('X', '2026-06-10')])).toBe(2025)
    expect(skolskaGodinaRoka([T('X', '2026-09-01')])).toBe(2025)
    expect(skolskaGodinaRoka([T('X', '2026-10-05')])).toBe(2025)
  })

  it('prazan rok nema školsku godinu', () => {
    expect(skolskaGodinaRoka([])).toBeNull()
  })
})

describe('predmetiStudenta', () => {
  beforeEach(postaviMemStorage)
  afterEach(ukloniStorage)

  // Druga godina u zimskom 2026/27; prošle godine (prva) imala je Matematiku 2 u letnjem.
  function drugaGodina() {
    byGroup.subjects('B3').set({ 'Programiranje 1 (NA)': true, 'Ekonomija': false })
    app.subjectsHistory.set({
      'Zimski 2025/26': ['Matematika 1'],
      'Letnji 2025/26': ['Matematika 2'],
      'Zimski 2026/27': ['Programiranje 1 (NA)'],
    })
  }

  it('januarski rok ne uzima predmete iz prošle školske godine', () => {
    drugaGodina()
    const s = predmetiStudenta('B3', 2026)!
    expect([...s].sort()).toEqual(['Programiranje 1 (NA)'])
  })

  it('septembarski rok (prošla školska godina) i dalje uzima predmete te godine', () => {
    drugaGodina()
    const s = predmetiStudenta('B3', 2025)!
    expect(s.has('Matematika 2')).toBe(true)
    expect(s.has('Matematika 1')).toBe(true)
  })

  it('preneseni predmet se vidi u svakom roku', () => {
    drugaGodina()
    byGroup.prevSubjects('B3').set([{ year: 1, subject: 'Matematika 2' }])
    expect(predmetiStudenta('B3', 2026)!.has('Matematika 2')).toBe(true)
  })

  it('bez školske godine uzima celu istoriju, kao ranije', () => {
    drugaGodina()
    expect(predmetiStudenta('B3')!.has('Matematika 2')).toBe(true)
  })

  it('null dok student nije birao predmete', () => {
    expect(predmetiStudenta('B3', 2026)).toBeNull()
  })
})

describe('prviDatum', () => {
  const termini = [{ date: '2027-01-20' }, { date: '2027-01-12' }, { date: '2027-01-14' }]
  it('najraniji datum', () => expect(prviDatum(termini)).toBe('2027-01-12'))
  it('od zadatog dana', () => expect(prviDatum(termini, '2027-01-13')).toBe('2027-01-14'))
  it('bez termina', () => {
    expect(prviDatum([])).toBeUndefined()
    expect(prviDatum(termini, '2027-02-01')).toBeUndefined()
  })
})

describe('slovoVrste', () => {
  it('samo za pismeni i usmeni', () => {
    const t = T('Ekonomija', '2027-01-28')
    expect(slovoVrste({ ...t, tip: 'ispit', type: 'P' })).toBe('P')
    expect(slovoVrste({ ...t, tip: 'ispit', type: 'U' })).toBe('U')
    expect(slovoVrste({ ...t, type: 'U' })).toBe('U')
    expect(slovoVrste({ ...t, tip: 'ispit' })).toBe('')
    expect(slovoVrste({ ...t, tip: 'kolokvijum' })).toBe('')
    expect(slovoVrste({ ...t, type: 'Kolokvijum' })).toBe('')
  })
})

describe('jedanPoPredmetu', () => {
  it('ostavlja prvi termin svakog predmeta, redom', () => {
    const t = (subject: string, start: string) => T(subject, '2027-01-28', start)
    const dan = [t('MPP', '09:00'), t('MPP', '11:00'), t('MPP', '13:00'), t('MLR', '09:00'), t('MLR', '12:00'), t('IT', '10:00'), t('IT', '14:00')]
    expect(jedanPoPredmetu(dan)).toEqual([t('MPP', '09:00'), t('MLR', '09:00'), t('IT', '10:00')])
  })

  it('pismeni i usmeni istog predmeta ostaju oba, a smene ne', () => {
    const t = (type: string, start: string): Termin => ({ ...T('PS', '2027-01-28', start), tip: 'ispit', type })
    expect(jedanPoPredmetu([t('P', '08:00'), t('P', '10:00'), t('U', '12:00'), t('U', '14:00')]))
      .toEqual([t('P', '08:00'), t('U', '12:00')])
  })

  it('prazan dan ostaje prazan', () => {
    expect(jedanPoPredmetu([])).toEqual([])
  })
})
