// Brojanje u functions/api/stat.ts. Test je ovde, a ne pored nje: Cloudflare
// Pages bi svaki fajl u functions/ objavio kao rutu.
import { describe, it, expect, vi, beforeEach } from 'vitest'

const upisano: { kljuc: string; polje: string; koliko: number }[] = []
const istice: string[] = []
vi.mock('@upstash/redis', () => ({
  Redis: class {
    pipeline() {
      const p = {
        hincrby(kljuc: string, polje: string, koliko: number) { upisano.push({ kljuc, polje, koliko }); return p },
        expire(kljuc: string) { istice.push(kljuc); return p },
        async exec() { return [] },
      }
      return p
    }
  },
}))

const { onRequestPost, poljaZa } = await import('../functions/api/stat')

const env = { UPSTASH_REDIS_REST_URL: 'https://x', UPSTASH_REDIS_REST_TOKEN: 't' }
const posalji = (telo: unknown, e: { UPSTASH_REDIS_REST_URL?: string; UPSTASH_REDIS_REST_TOKEN?: string } = env) =>
  onRequestPost({ request: new Request('https://x/api/stat', { method: 'POST', body: JSON.stringify(telo) }), env: e })

describe('POST /api/stat', () => {
  beforeEach(() => { upisano.length = 0; istice.length = 0 })

  it('sabira po danu i ništa drugo ne pamti', async () => {
    const res = await posalji({ dogadjaj: 'novi', endpoint: 'https://push/1', ime: 'Pera' })
    expect(res.status).toBe(200)
    expect(upisano).toHaveLength(1)
    expect(upisano[0].kljuc).toMatch(/^stat:\d{4}-\d{2}-\d{2}$/)
    expect(upisano[0].polje).toBe('novi')
    expect(istice).toEqual([upisano[0].kljuc])
  })

  it('povratak broji i kohortu, a prvi u nedelji i nedelju', async () => {
    await posalji({ dogadjaj: 'vratio', kohorta: '2026-12-14', prvaUNedelji: true })
    expect(upisano.map(u => u.polje)).toEqual(['vratio', 'vratio:2026-12-14', 'nedelja:2026-12-14'])
  })

  it('izbor prvog dana broji i izabrao_prvi_dan', async () => {
    await posalji({ dogadjaj: 'izabrao', prviDan: true })
    expect(upisano.map(u => u.polje)).toEqual(['izabrao', 'izabrao_prvi_dan'])
  })

  it('godina se broji samo kao broj za tu godinu', async () => {
    await posalji({ dogadjaj: 'godina', godina: '3', grupa: 'C13' })
    expect(upisano.map(u => [u.polje, u.koliko])).toEqual([['godina:3', 1]])
    for (const godina of ['5', 3, 'x', undefined]) {
      expect((await posalji({ dogadjaj: 'godina', godina })).status).toBe(400)
    }
    expect(upisano).toHaveLength(1)
  })

  it('uređaj se broji uz godinu ili sam, a nepoznat se preskače', async () => {
    await posalji({ dogadjaj: 'godina', godina: '2', uredjaj: 'ios:app:da' })
    await posalji({ dogadjaj: 'godina', uredjaj: 'android:web:ne' })
    await posalji({ dogadjaj: 'godina', godina: '1', uredjaj: 'Pixel 9' })
    expect(upisano.map(u => u.polje)).toEqual(['godina:2', 'uredjaj:ios:app:da', 'uredjaj:android:web:ne', 'godina:1'])
    expect((await posalji({ dogadjaj: 'godina', uredjaj: 'ios:app' })).status).toBe(400)
  })

  it('uključivanje u toku nedelje ispravlja uređaj', async () => {
    await posalji({ dogadjaj: 'notifikacije', uredjaj: 'ios:app' })
    expect(upisano.map(u => u.polje)).toEqual(['notifikacije', 'ukljucio:ios:app'])
  })

  it('nepoznat događaj ili loša kohorta se odbijaju', async () => {
    expect((await posalji({ dogadjaj: 'bilo-sta' })).status).toBe(400)
    expect((await posalji({ dogadjaj: 'vratio', kohorta: 'x:y' })).status).toBe(400)
    expect((await posalji({ dogadjaj: 'vratio' })).status).toBe(400)
    expect(upisano).toHaveLength(0)
  })

  it('paket ekrana (sendBeacon, text/plain) dodaje zbirove', async () => {
    const res = await onRequestPost({
      request: new Request('https://x/api/stat', {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: JSON.stringify({ dogadjaj: 'ekrani', ekrani: { 'rokovi-kalendar': { n: 3, s: 140, u: true } }, radnje: { 'izvoz-kalendar-rokovi': 1 } }),
      }),
      env,
    })
    expect(res.status).toBe(200)
    expect(upisano.map(u => [u.polje, u.koliko])).toEqual([
      ['ekran:rokovi-kalendar', 3],
      ['sekunde:rokovi-kalendar', 140],
      ['telefona:rokovi-kalendar', 1],
      ['radnja:izvoz-kalendar-rokovi', 1],
    ])
  })

  it('pokvareno telo se odbija', async () => {
    const res = await onRequestPost({ request: new Request('https://x/api/stat', { method: 'POST', body: '{nije json' }), env })
    expect(res.status).toBe(400)
    expect(upisano).toHaveLength(0)
  })

  it('bez Redis tajni vraća grešku umesto pada', async () => {
    expect((await posalji({ dogadjaj: 'novi' }, {})).status).toBe(503)
  })

  it('poljaZa ne prima ništa osim poznatih polja', () => {
    expect(poljaZa(null)).toBeNull()
    expect(poljaZa({ dogadjaj: 'notifikacije', kohorta: 'pre' })).toEqual(['notifikacije'])
  })
})
