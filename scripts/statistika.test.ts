import { describe, it, expect } from 'vitest'
import { dani, izvestaj, daniZaKohorte, daniDoPonedeljka, izvestajEkrana, izvestajGodina, izvestajPretplata, poDanima, saberi, redoviIz } from './statistika.mjs'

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

describe('izveštaj ekrana', () => {
  it('sabira ekrane i radnje, udeo poseta i prosečno vreme', () => {
    const tekst = izvestajEkrana({
      '2026-12-23': { novi: '2', vratio: '8', 'ekran:rokovi-kalendar': '12', 'telefona:rokovi-kalendar': '5', 'sekunde:rokovi-kalendar': '900', 'radnja:izvoz-kalendar-rokovi': '3' },
      '2026-12-24': { vratio: '10', 'ekran:rokovi-kalendar': '8', 'telefona:rokovi-kalendar': '5', 'sekunde:rokovi-kalendar': '300', 'ekran:raspored-sedmica': '30' },
    })
    expect(tekst).toMatch(/Raspored, sedmica\s+30\s+0\s+0%\s+0 s/)
    expect(tekst).toMatch(/Rokovi, kalendar\s+20\s+10\s+50%\s+1 min 00 s/)
    expect(tekst).toMatch(/Izvoz rokova u kalendar\s+3/)
    expect(tekst.indexOf('Raspored, sedmica')).toBeLessThan(tekst.indexOf('Rokovi, kalendar'))
  })

  it('bez podataka o ekranima ne piše ništa', () => {
    expect(izvestajEkrana({ '2026-12-23': { novi: '1' } })).toBe('')
  })
})

describe('godine studija po nedeljama', () => {
  it('sabira dane iste nedelje, a nedelje drži odvojeno', () => {
    const tekst = izvestajGodina({
      '2026-12-22': { 'godina:1': '6', 'godina:3': '1' },
      '2026-12-24': { 'godina:1': '3', vratio: '40' },
      '2026-12-28': { 'godina:4': '5' },
    }, '2026-12-29')
    expect(tekst).toContain('od 2026-12-21: 1. god. 9 (90%), 2. god. 0 (0%), 3. god. 1 (10%), 4. god. 0 (0%), ukupno 10')
    expect(tekst).toContain('od 2026-12-28 (u toku): 1. god. 0 (0%), 2. god. 0 (0%), 3. god. 0 (0%), 4. god. 5 (100%), ukupno 5')
  })

  it('bez podataka ne piše ništa', () => {
    expect(izvestajGodina({ '2026-12-22': { vratio: '3' } }, '2026-12-22')).toBe('')
  })

  it('traži dane od ponedeljka do početka perioda, ne starije od čuvanja', () => {
    expect(daniDoPonedeljka('2026-12-24', '2026-12-24')).toEqual(['2026-12-21', '2026-12-22', '2026-12-23'])
    expect(daniDoPonedeljka('2026-12-21', '2026-12-24')).toEqual([])
    expect(daniDoPonedeljka('2025-11-20', '2026-12-24')).toEqual([])
  })
})

describe('pretplate po godini, grupi i predmetima', () => {
  const pretplate = [
    { endpoint: 'https://push/tajna-1', keys: { auth: 'kljuc-1' }, godina: '1', grupa: 'A1', predmeti: ['Matematika 1', 'Ekonomija'], dodati: [] },
    { endpoint: 'https://push/tajna-2', keys: { auth: 'kljuc-2' }, godina: '1', grupa: 'A11', predmeti: ['Matematika 1'], dodati: [{ godina: 2 }] },
    JSON.stringify({ endpoint: 'https://push/tajna-3', keys: { auth: 'kljuc-3' }, godina: '4', grupa: 'D4' }),
    { endpoint: 'https://push/tajna-4', keys: { auth: 'kljuc-4' } },
    'pokvareno',
  ]
  const programi = { 1: { A1: 'ISiT', A11: 'MiO' }, 4: { D4: 'Softversko inženjerstvo' } }
  const tekst = izvestajPretplata(pretplate, programi)

  it('broji godine i smer, a stare pretplate posebno', () => {
    expect(tekst).toContain('Uređaji sa uključenim notifikacijama (5), udeo od 3 sa poznatom godinom:')
    expect(tekst).toMatch(/1\. godina\s+2\s+67%\s+ISiT 1, MiO 1/)
    expect(tekst).toMatch(/2\. godina\s+0\s+0%/)
    expect(tekst).toMatch(/4\. godina\s+1\s+33%\s+ISiT 1, MiO 0/)
    expect(tekst).toMatch(/nepoznato\s+2/)
  })

  it('broji grupe, predmete i dodate termine', () => {
    expect(tekst).toContain('1. godina: A1 1, A11 1')
    expect(tekst).toContain('udeo od 2 uređaja koji su izabrali predmete')
    expect(tekst).toMatch(/2\s+100%\s+Matematika 1/)
    expect(tekst).toMatch(/1\s+50%\s+Ekonomija/)
    expect(tekst).toContain('dodalo je 1 uređaja')
  })

  it('ne ispisuje endpoint ni ključeve', () => {
    expect(tekst).not.toMatch(/tajna|kljuc|https/)
  })

  it('bez pretplata ne piše ništa', () => {
    expect(izvestajPretplata([])).toBe('')
  })
})

describe('D1 i stari dani iz Redisa', () => {
  const izlaz = JSON.stringify([{ results: [
    { dan: '2026-12-24', polje: 'novi', broj: 3 },
    { dan: '2026-12-24', polje: 'ekran:deli', broj: 2 },
    { dan: '2026-12-25', polje: 'novi', broj: 1 },
  ], success: true, meta: {} }])

  it('redovi iz baze postaju brojevi po danu', () => {
    expect(poDanima(redoviIz(izlaz))).toEqual({
      '2026-12-24': { novi: 3, 'ekran:deli': 2 },
      '2026-12-25': { novi: 1 },
    })
  })

  it('dan prelaska se sabira, a dan iz jednog izvora ostaje isti', () => {
    const d1 = poDanima(redoviIz(izlaz))
    expect(saberi({ novi: '40', vratio: '7' }, d1['2026-12-24'])).toEqual({ novi: 43, vratio: '7', 'ekran:deli': 2 })
    expect(saberi({ novi: '40' }, undefined)).toEqual({ novi: '40' })
    expect(saberi(null, d1['2026-12-25'])).toEqual({ novi: 1 })
  })
})
