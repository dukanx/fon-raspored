import { describe, it, expect, afterEach, vi } from 'vitest'
import { request, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { brojDana, napraviServer, svojHost } from './server.mjs'

let server: Server | null = null
afterEach(() => { server?.close(); server = null })

async function pokreni(citaj: (dana: number) => Promise<string>) {
  const s = napraviServer(citaj)
  server = s
  await new Promise<void>(gotovo => s.listen(0, '127.0.0.1', gotovo))
  return (s.address() as AddressInfo).port
}

// request, a ne fetch, jer fetch ne da da se promeni Host niti šalje "..".
function zatrazi(port: number, path: string, { host = `localhost:${port}`, method = 'GET' } = {}) {
  return new Promise<{ status?: number; telo: string }>((resolve, reject) => {
    request({ port, host: '127.0.0.1', path, method, headers: { host } }, res => {
      let telo = ''
      res.on('data', d => { telo += d })
      res.on('end', () => resolve({ status: res.statusCode, telo }))
    }).on('error', reject).end()
  })
}

describe('strana za statistiku', () => {
  it('broj dana je ceo broj od 1 do 400', () => {
    expect(['1', '14', '400'].map(brojDana)).toEqual([1, 14, 400])
    expect(['0', '401', '-3', '1.5', '14;ls', '', null].map(brojDana)).toEqual([null, null, null, null, null, null, null])
  })

  it('odgovara samo na adresu ovog računara', () => {
    expect(svojHost('localhost:4599', 4599)).toBe(true)
    expect(svojHost('127.0.0.1:4599', 4599)).toBe(true)
    expect(svojHost('tudji-sajt.com:4599', 4599)).toBe(false)
    expect(svojHost(undefined, 4599)).toBe(false)
  })

  it('vraća podatke iz skripte za traženi period', async () => {
    const citaj = vi.fn(async () => '{"danas":"2026-12-27"}')
    const port = await pokreni(citaj)
    expect(await zatrazi(port, '/api/podaci?dana=30')).toEqual({ status: 200, telo: '{"danas":"2026-12-27"}' })
    expect(citaj).toHaveBeenCalledWith(30)
  })

  it('tuđ Host, upis i loš period se odbijaju pre čitanja baze', async () => {
    const citaj = vi.fn(async () => '{}')
    const port = await pokreni(citaj)
    expect((await zatrazi(port, '/api/podaci?dana=14', { host: 'tudji-sajt.com' })).status).toBe(403)
    expect((await zatrazi(port, '/api/podaci?dana=14', { method: 'POST' })).status).toBe(405)
    expect((await zatrazi(port, '/api/podaci?dana=9999')).status).toBe(400)
    expect(citaj).not.toHaveBeenCalled()
  })

  it('drugi fajlovi sa diska ne mogu da se otvore', async () => {
    const port = await pokreni(async () => '{}')
    expect((await zatrazi(port, '/')).telo).toContain('<h1>Statistika</h1>')
    for (const put of ['/../../.env.local', '/%2e%2e/%2e%2e/package.json', '/server.mjs', '/constructor']) {
      expect((await zatrazi(port, put)).status).toBe(404)
    }
  })

  it('razlog greške ostaje u terminalu, a strana dobije samo poruku', async () => {
    const uTerminalu = vi.spyOn(console, 'error').mockImplementation(() => {})
    const port = await pokreni(async () => { throw new Error('tajni razlog') })
    const { status, telo } = await zatrazi(port, '/api/podaci?dana=14')
    expect(status).toBe(500)
    expect(telo).not.toContain('tajni razlog')
    expect(uTerminalu).toHaveBeenCalledWith('tajni razlog')
    uTerminalu.mockRestore()
  })
})
