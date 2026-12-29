// Slanje u browseru (lib/statistikaEkrana.ts) sa lažnim document/window, da se
// vidi da se tokom korišćenja ništa ne šalje, nego tek kad aplikacija ode u
// pozadinu, i to jednim zahtevom.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

function napraviOkruzenje() {
  const slusaci: Record<string, (() => void)[]> = {}
  const na = (t: string, f: () => void) => { (slusaci[t] ??= []).push(f) }
  const mapa = new Map<string, string>()
  const storage = {
    getItem: (k: string) => mapa.get(k) ?? null,
    setItem: (k: string, v: string) => { mapa.set(k, v) },
    removeItem: (k: string) => { mapa.delete(k) },
  }
  const doc = { visibilityState: 'visible', addEventListener: na }
  const poslato: string[] = []
  let sat = 0
  vi.stubGlobal('document', doc)
  vi.stubGlobal('window', { localStorage: storage, sessionStorage: storage, addEventListener: na })
  vi.stubGlobal('navigator', { sendBeacon: (_url: string, telo: string) => { poslato.push(telo); return true } })
  vi.stubGlobal('fetch', () => { throw new Error('fetch ne sme da se zove') })
  vi.spyOn(performance, 'now').mockImplementation(() => sat)
  vi.stubEnv('NODE_ENV', 'production')
  return {
    poslato,
    mapa,
    protekne: (ms: number) => { sat += ms },
    sakrij: () => { doc.visibilityState = 'hidden'; slusaci.visibilitychange?.forEach(f => f()) },
    pokazi: () => { doc.visibilityState = 'visible'; slusaci.visibilitychange?.forEach(f => f()) },
  }
}

describe('statistikaEkrana u browseru', () => {
  beforeEach(() => { vi.resetModules() })
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks() })

  it('šalje jednom, tek u pozadini, sa vremenom samo dok se gleda', async () => {
    const o = napraviOkruzenje()
    const s = await import('./statistikaEkrana')
    s.udjiNaEkran('raspored-sedmica')
    o.protekne(20_000)
    s.udjiNaEkran('rokovi-kalendar')
    s.udjiNaEkran('rokovi-kalendar') // isti ekran dvaput (npr. dvostruki efekat) se ne broji
    o.protekne(40_000)
    s.zabeleziRadnju('izvoz-kalendar-rokovi')
    expect(o.poslato).toHaveLength(0)

    o.sakrij()
    expect(o.poslato).toHaveLength(1)
    expect(JSON.parse(o.poslato[0])).toEqual({
      dogadjaj: 'ekrani',
      ekrani: { 'raspored-sedmica': { n: 1, s: 20, u: true }, 'rokovi-kalendar': { n: 1, s: 40, u: true } },
      radnje: { 'izvoz-kalendar-rokovi': 1 },
    })

    // Vreme u pozadini se ne računa; povratak nije novo otvaranje ni nov telefon.
    o.protekne(3_600_000)
    o.pokazi()
    o.protekne(5_000)
    s.izadjiSaEkrana('rokovi-kalendar')
    s.udjiNaEkran('rokovi-kalendar')
    o.sakrij()
    expect(o.poslato).toHaveLength(2)
    expect(JSON.parse(o.poslato[1])).toEqual({
      dogadjaj: 'ekrani', ekrani: { 'rokovi-kalendar': { n: 1, s: 5 } }, radnje: {},
    })

    // Prazan paket se ne šalje.
    o.pokazi()
    s.izadjiSaEkrana('rokovi-kalendar')
    o.sakrij()
    expect(o.poslato).toHaveLength(2)
  })

  it('koraci novog telefona idu uz ekrane, jednom, i nastavljaju se drugog dana', async () => {
    const o = napraviOkruzenje()
    o.mapa.set('fon_statistika_koraci', '[]')
    const s = await import('./statistikaEkrana')
    s.udjiNaEkran('pocetna')
    s.zabeleziKorak('dodir')
    s.zabeleziKorak('dodir')
    s.zabeleziKorak('godina')
    expect(o.poslato).toHaveLength(0)
    o.sakrij()
    expect(o.poslato).toHaveLength(1)
    expect(JSON.parse(o.poslato[0])).toMatchObject({ ekrani: { pocetna: { n: 1 } }, koraci: ['dodir', 'godina'] })
    expect(JSON.parse(o.mapa.get('fon_statistika_koraci')!)).toEqual(['dodir', 'godina'])

    // Vrati se kasnije i završi: javlja se samo ostatak.
    o.pokazi()
    s.zabeleziKorak('dodir')
    s.zabeleziKorak('predmeti')
    s.zabeleziKorak('gotovo')
    o.sakrij()
    expect(JSON.parse(o.poslato[1]).koraci).toEqual(['podaci', 'predmeti', 'gotovo'])
    o.pokazi()
    s.zabeleziKorak('gotovo')
    o.sakrij()
    expect(o.poslato).toHaveLength(2)
  })

  it('telefon od pre brojanja koraka ih ne javlja', async () => {
    const o = napraviOkruzenje()
    const s = await import('./statistikaEkrana')
    s.zabeleziKorak('gotovo')
    o.sakrij()
    expect(o.poslato).toHaveLength(0)
    expect(o.mapa.size).toBe(0)
  })

  it('kad browser ne primi paket, koraci čekaju sledeće slanje', async () => {
    const o = napraviOkruzenje()
    o.mapa.set('fon_statistika_koraci', '[]')
    const s = await import('./statistikaEkrana')
    const primi = navigator.sendBeacon
    navigator.sendBeacon = () => false
    s.zabeleziKorak('dodir')
    o.sakrij()
    expect(o.mapa.get('fon_statistika_koraci')).toBe('[]')
    navigator.sendBeacon = primi
    o.pokazi()
    o.sakrij()
    expect(JSON.parse(o.poslato[0]).koraci).toEqual(['dodir'])
  })

  it('van produkcije ne radi ništa', async () => {
    const o = napraviOkruzenje()
    vi.stubEnv('NODE_ENV', 'development')
    const s = await import('./statistikaEkrana')
    s.udjiNaEkran('preneseni')
    s.zabeleziRadnju('deli-link')
    o.sakrij()
    expect(o.poslato).toHaveLength(0)
    expect(o.mapa.size).toBe(0)
  })
})
