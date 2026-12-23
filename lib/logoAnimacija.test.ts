import { describe, expect, it } from 'vitest'
import { IVICE, KRAJ, TRAJANJE, stanje } from './logoAnimacija'

// Prve dve koordinate putanje ("M x y ...").
const pocetak = (d: string) => d.slice(1).split(/[ L]+/).slice(0, 2).map(Number)

describe('animacija logoa', () => {
  it('na početku se ništa ne vidi', () => {
    const s = stanje(0)
    expect(s.ivice.every((d) => d === '')).toBe(true)
    expect(s.kockice.every((k) => k.vidljivost === 0)).toBe(true)
    expect(s.karike.every((k) => k.vidljivost === 0)).toBe(true)
  })

  it('na kraju je tačno statičan logo', () => {
    expect(stanje(TRAJANJE)).toEqual(KRAJ)
    expect(stanje(TRAJANJE + 5)).toEqual(KRAJ)
    expect(KRAJ.ivice).toEqual(IVICE.map((iv) => iv.d))
  })

  it('pred kraj prelaza svaki luk počinje tačno gde i njegova ivica', () => {
    // Malo pre kraja prelaza putanja je još izlomljena linija, ali već na ivici.
    const s = stanje(0.899)
    s.ivice.forEach((d, i) => {
      const [x, y] = pocetak(d)
      const [ex, ey] = pocetak(IVICE[i].d)
      expect(Math.hypot(x - ex, y - ey)).toBeLessThan(0.5)
    })
  })

  it('kadrovi su konačni brojevi (bez NaN)', () => {
    for (let t = 0; t <= TRAJANJE; t += 0.01) {
      const s = stanje(t)
      expect(s.ivice.join(' ')).not.toMatch(/NaN|Infinity/)
      expect(Number.isFinite(s.uvecanje)).toBe(true)
    }
  })
})
