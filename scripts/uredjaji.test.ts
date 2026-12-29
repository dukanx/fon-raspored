import { describe, it, expect } from 'vitest'
import { izvestajUredjaja, zbirUredjaja } from './statistika.mjs'

describe('uređaji sa notifikacijama po nedeljama', () => {
  const poDanu = {
    '2026-12-21': { 'uredjaj:android:web:ne': '4', 'uredjaj:android:web:da': '1', 'uredjaj:ios:app:da': '3' },
    '2026-12-23': { 'uredjaj:ios:web:ne': '2', 'ukljucio:android:web': '2' },
    '2026-12-28': { 'uredjaj:ios:app:ne': '1' },
  }

  it('koliko od koliko, a naknadno uključeni se ne broje dvaput', () => {
    expect(zbirUredjaja(poDanu)).toMatchObject([
      { nedelja: '2026-12-21', ukupno: 10, notif: 6, instalirana: 3 },
      { nedelja: '2026-12-28', ukupno: 1, notif: 0, instalirana: 1 },
    ])
    const tekst = izvestajUredjaja(poDanu, '2026-12-29')
    expect(tekst).toContain('od 2026-12-21: 6 od 10 (60%), instaliranu aplikaciju koristi 3')
    expect(tekst).toContain('od 2026-12-28 (u toku): 0 od 1 (0%)')
    expect(tekst).toMatch(/Android, u browseru +3 od +5 +60%/)
  })

  it('bez podataka ne piše ništa', () => {
    expect(izvestajUredjaja({ '2026-12-21': { novi: '3' }, '2026-12-22': null }, '2026-12-22')).toBe('')
  })
})
