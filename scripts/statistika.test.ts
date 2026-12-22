import { describe, it, expect } from 'vitest'
import { dani, izvestaj } from './statistika.mjs'

describe('statistika.mjs', () => {
  it('dani unazad, najstariji prvi', () => {
    expect(dani(3, '2027-01-01')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01'])
  })

  it('izveštaj sabira dane i povratak po nedelji prvog ulaska', () => {
    const tekst = izvestaj({
      '2026-12-21': { novi: '10', izabrao: '6', izabrao_prvi_dan: '5', notifikacije: '2' },
      '2026-12-22': { novi: '4', vratio: '3', 'vratio:2026-12-21': '3', 'nedelja:2026-12-21': '3' },
      '2026-12-29': { vratio: '5', 'vratio:2026-12-21': '2', 'nedelja:2026-12-21': '2', 'nedelja:pre': '3' },
    }, 394)
    expect(tekst).toContain('Ukupno: 14 novih, 6 izabralo predmete (5 prvog dana), 8 povrataka, 2 uključilo notifikacije.')
    expect(tekst).toContain('Od novih je 36% izabralo predmete prvog dana.')
    expect(tekst).toContain('Pretplaćenih na notifikacije sada: 394.')
    expect(tekst).toContain('od 2026-12-21 (14 novih): 2026-12-21: 3, 2026-12-28: 2')
    expect(tekst).toContain('od pre brojanja: 2026-12-28: 3')
  })
})
