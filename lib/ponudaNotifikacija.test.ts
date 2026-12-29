import { describe, it, expect, vi, afterEach } from 'vitest'
import { danasBg } from './date'
import { ponudaSad, preskocioPonudu, RAZMACI_DANA, trakaSme, vremeJe, vrstaPonude, type StanjePonude } from './ponudaNotifikacija'

const nikad: StanjePonude = { puta: 0, kad: null }

describe('vremeJe', () => {
  it('prvi put odmah, na bilo kom ekranu', () => {
    expect(vremeJe(nikad, '2026-12-29', 'raspored', false)).toBe(true)
    expect(vremeJe(nikad, '2026-12-29', 'rokovi', false)).toBe(true)
  })

  it('posle "kasnije" samo na Rokovima, i tek kad prođe razmak', () => {
    const s = { puta: 1, kad: '2026-12-29' }
    expect(vremeJe(s, '2026-12-31', 'rokovi', false)).toBe(false)
    expect(vremeJe(s, '2027-01-01', 'rokovi', false)).toBe(true)
    expect(vremeJe(s, '2027-01-01', 'raspored', false)).toBe(false)
    expect(vremeJe({ puta: 2, kad: '2027-01-01' }, '2027-01-07', 'rokovi', false)).toBe(false)
    expect(vremeJe({ puta: 2, kad: '2027-01-01' }, '2027-01-08', 'rokovi', false)).toBe(true)
  })

  it('najviše četiri puta', () => {
    expect(vremeJe({ puta: RAZMACI_DANA.length, kad: '2026-01-01' }, '2026-12-29', 'rokovi', false)).toBe(true)
    expect(vremeJe({ puta: RAZMACI_DANA.length + 1, kad: '2026-01-01' }, '2026-12-29', 'rokovi', false)).toBe(false)
  })

  it('tek instalirana aplikacija pita odmah, ali jednom', () => {
    const s = { puta: 4, kad: '2026-12-29' }
    expect(vremeJe(s, '2026-12-29', 'raspored', true)).toBe(true)
    expect(vremeJe({ ...s, uAplikaciji: true }, '2026-12-29', 'raspored', true)).toBe(false)
  })

  it('ko je nekad ranije odložio, a ne zna se kad, pita se odmah', () => {
    expect(vremeJe({ puta: 1, kad: null, uAplikaciji: true }, '2026-12-29', 'raspored', true)).toBe(true)
  })

  it('ko ih je sam isključio, više se ne pita', () => {
    expect(vremeJe({ puta: 0, kad: null, iskljucio: true }, '2026-12-29', 'rokovi', true)).toBe(false)
  })
})

describe('vrstaPonude', () => {
  const u = { telefon: true, instalirana: false, podrzava: true, dozvola: 'default' as NotificationPermission }

  it('telefon u browseru dobije korak za početni ekran, i kad notifikacije tu ne postoje', () => {
    expect(vrstaPonude(u)).toBe('instaliraj')
    expect(vrstaPonude({ ...u, podrzava: false })).toBe('instaliraj')
  })

  it('instalirana aplikacija pita za notifikacije, i na računaru', () => {
    expect(vrstaPonude({ ...u, instalirana: true })).toBe('ukljuci')
    expect(vrstaPonude({ ...u, telefon: false, instalirana: true })).toBe('ukljuci')
  })

  it('računar u browseru, odbijeno ili bez podrške: ništa', () => {
    expect(vrstaPonude({ ...u, telefon: false })).toBeNull()
    expect(vrstaPonude({ ...u, dozvola: 'denied' })).toBeNull()
    expect(vrstaPonude({ ...u, instalirana: true, podrzava: false })).toBeNull()
  })
})

describe('prvi ulazak na iPhone-u u browseru', () => {
  function lazniIphone(pocetno: Record<string, string> = {}) {
    const mapa = new Map(Object.entries(pocetno))
    const localStorage = {
      getItem: (k: string) => mapa.get(k) ?? null,
      setItem: (k: string, v: string) => { mapa.set(k, v) },
      removeItem: (k: string) => { mapa.delete(k) },
    }
    vi.stubGlobal('window', { localStorage, sessionStorage: localStorage, navigator: {}, matchMedia: () => ({ matches: false }) })
    vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X)', maxTouchPoints: 5, platform: 'iPhone' })
    return mapa
  }
  const posleTura = { fon_app_tour_seen: '1', fon_moji_termini_intro_seen: '1' }

  afterEach(() => { vi.unstubAllGlobals() })

  it('korak je deo tura, a traka ga ne prati istog dana', async () => {
    const mapa = lazniIphone()
    expect(trakaSme('A1')).toBe(false)
    expect(await ponudaSad('tur')).toBe('instaliraj')
    preskocioPonudu()
    for (const [k, v] of Object.entries(posleTura)) mapa.set(k, v)
    expect(trakaSme('A1')).toBe(false)
    expect(await ponudaSad('raspored')).toBeNull()
    expect(await ponudaSad('rokovi')).toBeNull()
  })

  it('sutradan ide samo traka, a prozor tek kad se ona zatvori', async () => {
    const mapa = lazniIphone({ ...posleTura, fon_ponuda_notif: JSON.stringify({ puta: 1, kad: '2026-01-01' }) })
    expect(trakaSme('A1')).toBe(true)
    expect(await ponudaSad('rokovi')).toBeNull()
    mapa.set('fon_install_banner_skriven', new Date().toISOString())
    expect(await ponudaSad('rokovi')).toBe('instaliraj')
    expect(await ponudaSad('raspored')).toBeNull()
  })

  it('preskočen slajd se računa jednom', () => {
    const mapa = lazniIphone()
    preskocioPonudu()
    preskocioPonudu()
    expect(JSON.parse(mapa.get('fon_ponuda_notif')!)).toEqual({ puta: 1, kad: danasBg() })
  })
})
