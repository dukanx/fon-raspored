import { describe, it, expect } from 'vitest'
import { izvestajKoraka, zbirKoraka, NAZIV_KORAKA } from './koraci.mjs'
import { KORACI } from '../lib/koraci'

const poDanu = {
  '2026-01-01': { novi: '500' }, // pre brojanja koraka
  '2026-01-02': { novi: '150', 'korak:dodir': '104', 'korak:godina': '90', 'korak:podaci': '70', 'korak:predmeti': '45', 'korak:gotovo': '40', 'korak:link-sa-pocetne': '4', 'korak:link': '6', 'korak:bez-grupe': '20', 'korak:bez-grupe-prosao': '8' },
  '2026-01-03': { novi: '150', 'korak:dodir': '100', 'korak:godina': '80', 'korak:podaci': '70', 'korak:predmeti': '55', 'korak:gotovo': '50' },
}

describe('izveštaj koraka', () => {
  it('imena prate korake iz lib/koraci', () => {
    expect(Object.keys(NAZIV_KORAKA)).toEqual([...KORACI])
  })

  it('sabira korake od prvog dana brojanja i kaže gde ih najviše stane', () => {
    const tekst = izvestajKoraka(poDanu)
    expect(tekst).toContain('od 2026-01-02')
    expect(tekst).toMatch(/Dodirnuli početnu\s+200\s+100%\n/)
    expect(tekst).toMatch(/Izabrali godinu\s+170\s+85%\s+30 stalo pre toga \(15%\)/)
    expect(tekst).toMatch(/Stigli do spiska predmeta\s+100\s+50%\s+40 stalo pre toga \(29%\)/)
    expect(tekst).toMatch(/Potvrdili predmete\s+90\s+45%/)
    expect(tekst).toContain('Najviše ih stane između „Počeli da unose podatke“ i „Stigli do spiska predmeta“.')
    expect(tekst).toContain('Prezime nije dalo grupu: 20, a do predmeta je ipak stiglo 8.')
    expect(tekst).toContain('Uzeli tuđ podeljen raspored: 10')
    expect(tekst).toContain('Novi koji početnu nisu ni dodirnuli: 90 od 300')
    expect(tekst).not.toContain('Prezime daje više grupa')
    expect(tekst).not.toContain('Malo podataka')
  })

  it('ispod 100 telefona upozori da je rano', () => {
    expect(izvestajKoraka({ '2026-01-02': { novi: '5', 'korak:dodir': '3' } })).toContain('Malo podataka')
  })

  it('strana dobije isti najgori korak i upozorenje kao izveštaj', () => {
    expect(zbirKoraka(poDanu)).toMatchObject({ od: '2026-01-02', najgori: 'predmeti', malo: false, nisuDodirnuli: 90 })
    expect(zbirKoraka({ '2026-01-02': { novi: '2', 'korak:dodir': '3' } })).toMatchObject({ najgori: 'godina', malo: true, nisuDodirnuli: 0 })
  })

  it('ko je krenuo pre perioda ne pravi udeo preko 100%', () => {
    const z = zbirKoraka({ '2026-01-05': { novi: '1', 'korak:dodir': '2', 'korak:godina': '2', 'korak:podaci': '3', 'korak:predmeti': '5', 'korak:gotovo': '4' } })
    expect(z?.koraci.map(k => [k.n, k.otpalo])).toEqual([[5, 0], [5, 0], [5, 0], [5, 0], [4, 1]])
  })

  it('bez koraka ne piše ništa', () => {
    expect(izvestajKoraka({ '2026-01-01': { novi: '3' }, '2026-01-02': null })).toBe('')
    expect(zbirKoraka({})).toBeNull()
  })
})
