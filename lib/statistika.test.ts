import { describe, it, expect, vi, afterEach } from 'vitest'
import { posetaZaDanas, izborPredmeta, ukljuceneNotifikacije, nedeljnaPrijava, nedeljaOd, type StanjeStatistike } from './statistika'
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
    expect(ukljuceneNotifikacije(prazno, '2026-12-22', 'android:web')).toEqual({ dogadjaj: 'notifikacije' })
    expect(ukljuceneNotifikacije({ ...prazno, notifikacije: true }, '2026-12-22', 'android:web')).toBeNull()
  })

  it('telefon već javljen ove nedelje bez njih ispravlja nedeljni broj', () => {
    const s = { ...prazno, uredjajNedelja: '2026-12-21', uredjajNotif: false }
    expect(ukljuceneNotifikacije(s, '2026-12-22', 'ios:app')).toEqual({ dogadjaj: 'notifikacije', uredjaj: 'ios:app' })
    // Sledeće nedelje se ionako javlja ponovo.
    expect(ukljuceneNotifikacije(s, '2026-12-28', 'ios:app')).toEqual({ dogadjaj: 'notifikacije' })
  })
})

describe('nedeljnaPrijava', () => {
  it('godina i uređaj zajedno, jednom nedeljno po telefonu', () => {
    expect(nedeljnaPrijava(prazno, '2026-12-24', '3', 'android:app', true)).toEqual({ dogadjaj: 'godina', godina: '3', uredjaj: 'android:app:da' })
    const s = { ...prazno, godinaNedelja: '2026-12-21', uredjajNedelja: '2026-12-21' }
    expect(nedeljnaPrijava(s, '2026-12-27', '3', 'android:app', true)).toBeNull()
    expect(nedeljnaPrijava(s, '2026-12-28', '3', 'ios:web', false)).toEqual({ dogadjaj: 'godina', godina: '3', uredjaj: 'ios:web:ne' })
  })

  it('godina već javljena pre nego što se uređaj brojao: ide samo uređaj', () => {
    const s = { ...prazno, godinaNedelja: '2026-12-21' }
    expect(nedeljnaPrijava(s, '2026-12-24', '4', 'racunar:web', false)).toEqual({ dogadjaj: 'godina', uredjaj: 'racunar:web:ne' })
  })

  it('bez izabrane ili sa čudnom godinom se ne javlja', () => {
    expect(nedeljnaPrijava(prazno, '2026-12-24', null, 'ios:web', false)).toBeNull()
    expect(nedeljnaPrijava(prazno, '2026-12-24', '5', 'ios:web', false)).toBeNull()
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
    vi.stubGlobal('window', { localStorage, sessionStorage: localStorage, navigator: {}, matchMedia: () => ({ matches: false }) })
    vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (Linux; Android 15)', maxTouchPoints: 5, platform: 'Linux armv8l' })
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

  it('godina se javi posle posete, a izbor predmeta istog dana je ne ponavlja', async () => {
    const { poslato, mapa } = lazniTelefon({ fon_saved_group: 'C13', fon_saved_year: '3' })
    const st = await import('./statistika')
    void st.zabeleziPosetu()
    await st.zabeleziIzbor()
    await st.zabeleziPosetu()
    expect(poslato).toEqual([{ dogadjaj: 'vratio', kohorta: 'pre', prvaUNedelji: true }, { dogadjaj: 'godina', godina: '3', uredjaj: 'android:web:ne' }])
    expect(JSON.parse(mapa.get('fon_statistika')!).godinaNedelja).toBe(nedeljaOd(danasBg()))
  })

  it('koraci do predmeta se broje samo telefonu koji sad prvi put ulazi', async () => {
    const nov = lazniTelefon({})
    const st = await import('./statistika')
    const poseta = st.zabeleziPosetu()
    // Odmah, a ne tek kad server odgovori.
    expect(nov.mapa.get('fon_statistika_koraci')).toBe('[]')
    await poseta

    const stari = lazniTelefon({ fon_statistika: JSON.stringify({ ...prazno, prvi: '2026-12-20', poslednji: '2026-12-20' }) })
    await st.zabeleziPosetu()
    expect(stari.mapa.has('fon_statistika_koraci')).toBe(false)
  })

  it('ponovljena prijava posete ne briše već zabeležene korake', async () => {
    const { mapa } = lazniTelefon({ fon_statistika_koraci: '["dodir"]' })
    const st = await import('./statistika')
    await st.zabeleziPosetu()
    expect(mapa.get('fon_statistika_koraci')).toBe('["dodir"]')
  })

  it('nov telefon javi godinu tek kad je izabere', async () => {
    const { poslato, mapa } = lazniTelefon({})
    const st = await import('./statistika')
    await st.zabeleziPosetu()
    mapa.set('fon_saved_year', '1')
    await st.zabeleziIzbor()
    expect(poslato).toEqual([{ dogadjaj: 'novi' }, { dogadjaj: 'izabrao', prviDan: true }, { dogadjaj: 'godina', godina: '1', uredjaj: 'android:web:ne' }])
  })

  it('nov telefon koji posle izbora uključi notifikacije ispravi nedeljni broj', async () => {
    const { poslato, mapa } = lazniTelefon({ fon_saved_year: '1' })
    const st = await import('./statistika')
    await st.zabeleziPosetu()
    await st.zabeleziNotifikacije()
    expect(poslato.at(-1)).toEqual({ dogadjaj: 'notifikacije', uredjaj: 'android:web' })
    expect(JSON.parse(mapa.get('fon_statistika')!)).toMatchObject({ notifikacije: true, uredjajNotif: true })
  })

  it('godina koju server nije primio ostaje za sledeće otvaranje', async () => {
    const { mapa } = lazniTelefon({ fon_saved_year: '2' })
    vi.stubGlobal('fetch', async () => ({ ok: false }))
    const st = await import('./statistika')
    await st.zabeleziPosetu()
    expect(mapa.has('fon_statistika')).toBe(false)
  })
})
