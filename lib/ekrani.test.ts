import { describe, it, expect } from 'vitest'
import { prazanPaket, prazan, otvoren, gledano, radnja, teloZa, uvecanjaZa, NAJDUZE_GLEDANJE_MS } from './ekrani'

describe('paket ekrana', () => {
  it('broji otvaranja i vreme, a telefon samo prvi put danas', () => {
    const p = prazanPaket()
    expect(prazan(p)).toBe(true)
    otvoren(p, 'rokovi-kalendar', [])
    gledano(p, 'rokovi-kalendar', 61_400)
    otvoren(p, 'rokovi-kalendar', [])
    otvoren(p, 'raspored-sedmica', ['raspored-sedmica'])
    radnja(p, 'izvoz-kalendar-rokovi')
    radnja(p, 'izvoz-kalendar-rokovi')
    expect(teloZa(p)).toEqual({
      dogadjaj: 'ekrani',
      ekrani: { 'rokovi-kalendar': { n: 2, s: 61, u: true }, 'raspored-sedmica': { n: 1, s: 0 } },
      radnje: { 'izvoz-kalendar-rokovi': 2 },
    })
  })

  it('jedno gledanje se računa najviše 30 minuta', () => {
    const p = prazanPaket()
    gledano(p, 'raspored-lista', 5 * 3600 * 1000)
    gledano(p, 'raspored-lista', -5)
    expect(p.ekrani['raspored-lista']?.ms).toBe(NAJDUZE_GLEDANJE_MS)
  })
})

describe('uvecanjaZa (server)', () => {
  it('pretvara paket u polja za taj dan', () => {
    expect(uvecanjaZa({
      dogadjaj: 'ekrani',
      ekrani: { 'rokovi-kalendar': { n: 2, s: 61, u: true }, 'raspored-sedmica': { n: 1, s: 0 } },
      radnje: { 'deli-link': 1, 'github-link': 2 },
    })).toEqual({
      'ekran:rokovi-kalendar': 2,
      'sekunde:rokovi-kalendar': 61,
      'telefona:rokovi-kalendar': 1,
      'ekran:raspored-sedmica': 1,
      'radnja:deli-link': 1,
      'radnja:github-link': 2,
    })
  })

  it('preskače nepoznato, negativno i necelo, i seče prevelike brojeve', () => {
    expect(uvecanjaZa({
      dogadjaj: 'ekrani',
      ekrani: { 'admin': { n: 5 }, 'rokovi-lista': { n: -3, s: 1.5, u: 'da' }, 'preneseni': { n: 1e9, s: 1e9 } },
      radnje: { 'izvoz-slika-rokovi': 999, 'nesto': 4 },
      id: 'abc',
    })).toEqual({ 'ekran:preneseni': 200, 'sekunde:preneseni': 6 * 3600, 'radnja:izvoz-slika-rokovi': 50 })
  })

  it('koraci novog telefona dodaju po jedan, nepoznati se preskaču', () => {
    expect(uvecanjaZa({ dogadjaj: 'ekrani', ekrani: {}, radnje: {}, koraci: ['dodir', 'godina', 'godina', 'nesto'] }))
      .toEqual({ 'korak:dodir': 1, 'korak:godina': 1 })
    expect(uvecanjaZa({ dogadjaj: 'ekrani', koraci: { dodir: 100 } })).toBeNull()
  })

  it('bez ičega korisnog ili drugog događaja vraća null', () => {
    expect(uvecanjaZa(null)).toBeNull()
    expect(uvecanjaZa({ dogadjaj: 'novi' })).toBeNull()
    expect(uvecanjaZa({ dogadjaj: 'ekrani', ekrani: { 'deli': { n: 0, s: 0 } } })).toBeNull()
  })
})
