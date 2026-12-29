// Brojanje u functions/api/stat.ts. Test je ovde, a ne pored nje: Cloudflare
// Pages bi svaki fajl u functions/ objavio kao rutu.
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { onRequestPost, poljaZa, UPIS } from '../functions/api/stat'
import type { Env } from './funkcije'

// Lažna D1: pamti šta bi upit upisao. Sam SQL proverava baza, ne ovaj test.
const upisano: { dan: string; polje: string; koliko: number }[] = []
let upita = 0
const STATISTIKA = {
  prepare: (sql: string) => ({
    bind: (...v: unknown[]) => ({
      async run() {
        expect(sql).toBe(UPIS)
        upita++
        const [dan, brojevi] = v as [string, string]
        for (const [polje, koliko] of Object.entries(JSON.parse(brojevi) as Record<string, number>)) upisano.push({ dan, polje, koliko })
      },
    }),
  }),
}

const env: Env = { STATISTIKA }
const posalji = (telo: unknown, e: Env = env) =>
  onRequestPost({ request: new Request('https://x/api/stat', { method: 'POST', body: JSON.stringify(telo) }), env: e })

describe('POST /api/stat', () => {
  beforeEach(() => { upisano.length = 0; upita = 0 })

  it('sabira po danu i ništa drugo ne pamti', async () => {
    const res = await posalji({ dogadjaj: 'novi', endpoint: 'https://push/1', ime: 'Pera' })
    expect(res.status).toBe(200)
    expect(upisano).toHaveLength(1)
    expect(upisano[0].dan).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(upisano[0]).toMatchObject({ polje: 'novi', koliko: 1 })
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
    expect(upita).toBe(1)
  })

  it('pokvareno telo se odbija', async () => {
    const res = await onRequestPost({ request: new Request('https://x/api/stat', { method: 'POST', body: '{nije json' }), env })
    expect(res.status).toBe(400)
    expect(upisano).toHaveLength(0)
  })

  it('bez baze ili kad baza ne radi vraća grešku umesto pada', async () => {
    expect((await posalji({ dogadjaj: 'novi' }, {})).status).toBe(503)
    const pokvarena = { prepare: () => ({ bind: () => ({ run: () => Promise.reject(new Error('dnevni limit')) }) }) }
    const greska = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect((await posalji({ dogadjaj: 'novi' }, { STATISTIKA: pokvarena })).status).toBe(503)
    greska.mockRestore()
  })

  it('poljaZa ne prima ništa osim poznatih polja', () => {
    expect(poljaZa(null)).toBeNull()
    expect(poljaZa({ dogadjaj: 'notifikacije', kohorta: 'pre' })).toEqual(['notifikacije'])
  })
})
