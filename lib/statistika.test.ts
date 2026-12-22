import { describe, it, expect, vi, afterEach } from 'vitest'
import { posetaZaDanas, izborPredmeta, ukljuceneNotifikacije, nedeljaOd, type StanjeStatistike } from './statistika'
import { danasBg } from './date'

const prazno: StanjeStatistike = { prvi: null, poslednji: null, izabrao: false, notifikacije: false }

describe('danasBg', () => {
  it('dan po Beogradu, ne po UTC', () => {
    // 23:30 UTC 31.12. je već 1.1. u Beogradu
    expect(danasBg(new Date('2026-12-31T23:30:00Z'))).toBe('2027-01-01')
  })
})

describe('nedeljaOd', () => {
  it('ponedeljak iste nedelje', () => {
    expect(nedeljaOd('2026-12-22')).toBe('2026-12-21') // utorak
    expect(nedeljaOd('2026-12-21')).toBe('2026-12-21') // ponedeljak
    expect(nedeljaOd('2026-12-27')).toBe('2026-12-21') // nedelja
  })
})

describe('posetaZaDanas', () => {
  it('prvi ulazak je nov posetilac', () => {
    expect(posetaZaDanas(prazno, '2026-12-22', false)).toEqual({ dogadjaj: 'novi' })
  })

  it('telefon koji je koristio aplikaciju pre brojanja se vratio, kohorta "pre"', () => {
    expect(posetaZaDanas(prazno, '2026-12-22', true)).toEqual({ dogadjaj: 'vratio', kohorta: 'pre', prvaUNedelji: true })
  })

  it('isti dan se ne broji dvaput', () => {
    const s = { ...prazno, prvi: '2026-12-22', poslednji: '2026-12-22', nedelja: '2026-12-21' }
    expect(posetaZaDanas(s, '2026-12-22', true)).toBeNull()
  })

  it('drugi dan je povratak, sa nedeljom prvog ulaska', () => {
    const s = { ...prazno, prvi: '2026-12-15', poslednji: '2026-12-16', nedelja: '2026-12-14' }
    expect(posetaZaDanas(s, '2026-12-22', true)).toEqual({ dogadjaj: 'vratio', kohorta: '2026-12-14', prvaUNedelji: true })
  })

  it('drugi povratak iste nedelje nije prvi u nedelji', () => {
    const s = { ...prazno, prvi: '2026-12-15', poslednji: '2026-12-22', nedelja: '2026-12-21' }
    expect(posetaZaDanas(s, '2026-12-23', true)).toEqual({ dogadjaj: 'vratio', kohorta: '2026-12-14', prvaUNedelji: false })
  })

  it('poseta koja nije javljena (bez interneta) ne pomera stanje, pa se javi sledeći put', () => {
    expect(posetaZaDanas(prazno, '2026-12-23', false)).toEqual({ dogadjaj: 'novi' })
  })
})

describe('izborPredmeta', () => {
  it('prvi izbor istog dana kad je prvi ulazak', () => {
    expect(izborPredmeta({ ...prazno, prvi: '2026-12-22' }, '2026-12-22')).toEqual({ dogadjaj: 'izabrao', prviDan: true })
  })

  it('izbor posle prvog dana', () => {
    expect(izborPredmeta({ ...prazno, prvi: '2026-12-20' }, '2026-12-22')).toEqual({ dogadjaj: 'izabrao', prviDan: false })
  })

  it('broji se samo prvi izbor', () => {
    expect(izborPredmeta({ ...prazno, prvi: '2026-12-20', izabrao: true }, '2026-12-22')).toBeNull()
  })

  it('telefon od pre brojanja je predmete već birao', () => {
    expect(izborPredmeta({ ...prazno, prvi: 'pre' }, '2026-12-22')).toBeNull()
  })

  it('dok poseta nije zabeležena, izbor se ne broji (možda je telefon od pre brojanja)', () => {
    expect(izborPredmeta(prazno, '2026-12-22')).toBeNull()
  })
})

describe('ukljuceneNotifikacije', () => {
  it('jednom po telefonu', () => {
    expect(ukljuceneNotifikacije(prazno)).toEqual({ dogadjaj: 'notifikacije' })
    expect(ukljuceneNotifikacije({ ...prazno, notifikacije: true })).toBeNull()
  })
})

// Browser deo: izbor predmeta čeka da se poseta zabeleži (Codex, PR 18).
describe('zabeleziIzbor posle posete', () => {
  function lazniTelefon(pocetno: Record<string, string>) {
    const mapa = new Map(Object.entries(pocetno))
    const localStorage = {
      getItem: (k: string) => mapa.get(k) ?? null,
      setItem: (k: string, v: string) => { mapa.set(k, v) },
      removeItem: (k: string) => { mapa.delete(k) },
    }
    const poslato: unknown[] = []
    vi.stubGlobal('window', { localStorage, sessionStorage: localStorage })
    vi.stubGlobal('fetch', async (_url: string, init: { body: string }) => {
      poslato.push(JSON.parse(init.body))
      await new Promise(r => setTimeout(r, 20)) // server odgovara sa zakašnjenjem
      return { ok: true }
    })
    vi.stubEnv('NODE_ENV', 'production')
    return { poslato, mapa }
  }

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('stari korisnik koji potvrdi predmete odmah po otvaranju ne broji se kao nov izbor', async () => {
    const { poslato } = lazniTelefon({ fon_saved_group: 'C13' })
    const st = await import('./statistika')
    const poseta = st.zabeleziPosetu()
    await st.zabeleziIzbor()
    await poseta
    expect(poslato).toEqual([{ dogadjaj: 'vratio', kohorta: 'pre', prvaUNedelji: true }])
  })

  it('nov telefon koji izabere predmete prvog dana se broji, posle posete', async () => {
    const { poslato } = lazniTelefon({})
    const st = await import('./statistika')
    void st.zabeleziPosetu()
    await st.zabeleziIzbor()
    expect(poslato).toEqual([{ dogadjaj: 'novi' }, { dogadjaj: 'izabrao', prviDan: true }])
  })
})
