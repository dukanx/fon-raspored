import { describe, it, expect } from 'vitest'
import { zaStranu } from '../statistika.mjs'

describe('podaci za stranu', () => {
  const podaci = zaStranu({
    poDanu: {
      '2026-12-22': {},
      '2026-12-23': { novi: '4', vratio: '6', izabrao: '2', izabrao_prvi_dan: '1', 'nedelja:pre': '6', 'ekran:deli': '3', 'telefona:deli': '2', 'sekunde:deli': '30' },
    },
    dodatniDani: { '2026-12-21': { novi: '5' } },
    daniNedelje: { '2026-12-21': { novi: '5', 'godina:1': '7' } },
    pretplate: [
      { endpoint: 'https://push/tajna-1', keys: { auth: 'kljuc-1' }, godina: '1', grupa: 'A2', predmeti: ['Ekonomija'] },
      { endpoint: 'https://push/tajna-2', keys: { auth: 'kljuc-2' } },
    ],
    programi: { 1: { A10: 'MiO', A1: 'ISiT', A2: 'ISiT' } },
    danas: '2026-12-23',
  })

  it('dan bez upisa je prazan, a ne nula', () => {
    expect(podaci.dani.map(d => d.prazan)).toEqual([true, false])
    expect(podaci.dani[1]).toMatchObject({ dan: '2026-12-23', novi: 4, vratio: 6, izabrao: 2, izabraoPrvogDana: 1 })
  })

  it('isti zbirovi kao u izveštaju: kohorta i godine iz cele nedelje', () => {
    expect(podaci.povratak).toMatchObject([
      { kohorta: 'pre', nedelje: { '2026-12-21': 6 } },
      { kohorta: '2026-12-21', velicina: 9, nedelje: {}, istekla: false },
    ])
    expect(podaci.godine).toEqual([{ nedelja: '2026-12-21', godine: { 1: 7, 2: 0, 3: 0, 4: 0 }, ukupno: 7 }])
    expect(podaci.ekrani).toMatchObject({ posete: 10, ekrani: [{ naziv: 'Tuđi podeljen raspored', otvaranja: 3, telefona: 2, sekunde: 30 }] })
  })

  it('sve grupe iz rasporeda, i one bez pretplata, po broju grupe', () => {
    expect(podaci.pretplate.poGodini[0]).toMatchObject({
      godina: '1', n: 1, isit: 1, mio: 0,
      grupe: [{ ime: 'A1', n: 0, smer: 'ISiT' }, { ime: 'A2', n: 1, smer: 'ISiT' }, { ime: 'A10', n: 0, smer: 'MiO' }],
    })
    expect(podaci.pretplate).toMatchObject({ ukupno: 2, bezGodine: 1, predmeti: [['Ekonomija', 1]] })
  })

  it('koraci su null dok nijedan nije zabeležen', () => {
    expect(podaci.koraci).toBeNull()
  })

  it('u podacima nema endpoint-a ni ključeva', () => {
    expect(JSON.stringify(podaci)).not.toMatch(/tajna|kljuc|https/)
  })
})
