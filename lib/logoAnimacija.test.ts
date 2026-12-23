import { describe, expect, it } from 'vitest'
import { KRAJ, LUKOVI, TRAJANJE, stanje } from './logoAnimacija'

// Prve dve koordinate putanje ("M x y ...").
const pocetak = (d: string) => d.slice(1).split(/[ L]+/).slice(0, 2).map(Number)

describe('animacija logoa', () => {
  it('na početku se ništa ne vidi', () => {
    const s = stanje(0)
    expect(s.lukovi.every((l) => l.d === '')).toBe(true)
    expect(s.kockice.every((k) => k.vidljivost === 0)).toBe(true)
    expect(s.karike.every((k) => k.vidljivost === 0)).toBe(true)
  })

  it('pun FON logo stoji pre nego što krene u kalendar', () => {
    // Između ovih trenutaka se ništa ne pomera: isti kadar.
    expect(stanje(0.46)).toEqual(stanje(0.54))
    expect(stanje(0.46).lukovi.every((l) => l.d !== '' && l.vidljivost === 1)).toBe(true)
  })

  it('na kraju je tačno statičan logo', () => {
    expect(stanje(TRAJANJE)).toEqual(KRAJ)
    expect(stanje(TRAJANJE + 5)).toEqual(KRAJ)
    const ivice = LUKOVI.flatMap((l) => ('d' in l.cilj ? [l.cilj.d] : []))
    expect(KRAJ.lukovi.filter((l) => l.d).map((l) => l.d)).toEqual(ivice)
    expect(ivice).toHaveLength(5)
  })

  it('pred kraj prelaza svaki luk počinje tačno gde i njegova ivica', () => {
    // Malo pre kraja prelaza putanja je još izlomljena linija, ali već na ivici.
    const s = stanje(1.049)
    LUKOVI.forEach((l, i) => {
      if (!('d' in l.cilj)) return
      const [x, y] = pocetak(s.lukovi[i].d)
      const [ex, ey] = pocetak(l.cilj.d)
      expect(Math.hypot(x - ex, y - ey)).toBeLessThan(0.5)
    })
  })

  it('kadrovi su konačni brojevi (bez NaN)', () => {
    for (let t = 0; t <= TRAJANJE; t += 0.01) {
      const s = stanje(t)
      expect(s.lukovi.map((l) => l.d).join(' ')).not.toMatch(/NaN|Infinity/)
      expect(Number.isFinite(s.uvecanje)).toBe(true)
    }
  })
})
