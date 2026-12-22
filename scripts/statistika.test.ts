import { describe, it, expect } from 'vitest'
import { dani, izvestaj, daniZaKohorte } from './statistika.mjs'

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

// Veličina kohorte iz cele njene nedelje, i kad je deo nedelje van perioda (Codex, PR 18).
describe('veličina kohorte van perioda', () => {
  const period = {
    '2026-12-23': { vratio: '4', 'nedelja:2026-12-14': '4' },
    '2026-12-24': { novi: '2' },
  }

  it('traži dane cele nedelje kohorte koji nisu u periodu, ne posle danas', () => {
    expect(daniZaKohorte(period, '2026-12-24')).toEqual([
      '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20',
      '2026-12-21', '2026-12-22',
    ])
  })

  it('veličina se računa iz dodatnih dana, a povratak samo iz perioda', () => {
    const tekst = izvestaj(period, null, { '2026-12-15': { novi: '7', 'nedelja:pre': '9' }, '2026-12-21': { novi: '1' } }, '2026-12-24')
    expect(tekst).toContain('od 2026-12-14 (7 novih): 2026-12-21: 4')
    expect(tekst).toContain('od 2026-12-21 (3 novih): još niko')
    expect(tekst).not.toContain('od pre brojanja')
  })

  it('kohorta starija od čuvanja piše da broj novih nije sačuvan', () => {
    const tekst = izvestaj({ '2026-12-24': { 'nedelja:2025-01-06': '1' } }, null, {}, '2026-12-24')
    expect(tekst).toContain('od 2025-01-06 (broj novih više nije sačuvan): 2026-12-21: 1')
  })
})
