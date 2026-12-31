import { existsSync, readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { beforeEach, describe, expect, it } from 'vitest'

// public/sw.js se izvršava ceo, uz lažan server i lažan Cache Storage, pa se
// gleda šta telefon dobije bez interneta posle nove objave.

const POREKLO = 'https://fon.test'
const RUTE = ['/', '/raspored', '/rokovi', '/preneseni', '/izborni', '/deli']
const KOD = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8')

const putanja = (r: string | { url: string }) => {
  const u = new URL(typeof r === 'string' ? r : r.url, POREKLO)
  return u.pathname + u.search
}

class LazniKes {
  unosi = new Map<string, Response>()
  async match(r: string | { url: string }) { return this.unosi.get(putanja(r))?.clone() }
  async put(r: string | { url: string }, res: Response) { this.unosi.set(putanja(r), res) }
  async delete(r: string | { url: string }) { return this.unosi.delete(putanja(r)) }
  async keys() { return [...this.unosi.keys()].map(k => ({ url: POREKLO + k })) }
}

class LazniKesevi {
  svi = new Map<string, LazniKes>()
  async open(ime: string) {
    if (!this.svi.has(ime)) this.svi.set(ime, new LazniKes())
    return this.svi.get(ime)!
  }
  async keys() { return [...this.svi.keys()] }
  async delete(ime: string) { return this.svi.delete(ime) }
}

// Jedna objava: svaka strana ima svoj i zajednički chunk, sa verzijom u imenu.
const strana = (ruta: string, v: string) => {
  const ime = ruta.slice(1) || 'index'
  return `<script src="/_next/static/chunks/zajednicki-${v}.js"></script>` +
    `<script>self.__next_f.push([1,"0:{\\"b\\":\\"build-${v}\\"}/_next/static/chunks/${ime}-${v}.js\\"")</script>`
}

class Server {
  fajlovi = new Map<string, string>()
  zahtevi: string[] = []
  // Koliko još zahteva prolazi pre nego što veza pukne.
  preostalo = Infinity
  objavi(v: string) {
    this.fajlovi.clear() // stari chunk-ovi na serveru više ne postoje
    for (const r of RUTE) {
      this.fajlovi.set(r, strana(r, v))
      this.fajlovi.set(`/_next/static/chunks/${r.slice(1) || 'index'}-${v}.js`, `js ${r} ${v}`)
    }
    this.fajlovi.set(`/_next/static/chunks/zajednicki-${v}.js`, `js ${v}`)
    this.fajlovi.set('/data/rokovi.json', `{"v":"${v}"}`)
  }
  fetch = async (r: string | { url: string }) => {
    const p = putanja(r)
    if (this.preostalo <= 0) throw new TypeError('Failed to fetch')
    this.preostalo--
    this.zahtevi.push(p)
    const telo = this.fajlovi.get(p.split('?')[0])
    if (telo === undefined) return new Response('nema', { status: 404 })
    const tip = p.startsWith('/_next/') ? 'text/javascript' : p.endsWith('.json') ? 'application/json' : 'text/html'
    return new Response(telo, { headers: { 'content-type': tip } })
  }
}

type Slusalac = (e: Record<string, unknown>) => void

function pokreniWorker(server: Server, caches: LazniKesevi) {
  const slusaoci: Record<string, Slusalac> = {}
  const self = {
    location: { origin: POREKLO },
    addEventListener: (tip: string, f: Slusalac) => { slusaoci[tip] = f },
    skipWaiting: () => { },
    clients: { claim: async () => { } },
  }
  runInNewContext(KOD, { self, caches, fetch: server.fetch, Response, URL, Set, console })

  // Vraća odgovor, a pre toga sačeka i sav posao u pozadini (waitUntil).
  const javi = async (tip: string, podaci: Record<string, unknown> = {}) => {
    const posao: Promise<unknown>[] = []
    let odgovor: Promise<Response> | undefined
    slusaoci[tip]({
      ...podaci,
      waitUntil: (p: Promise<unknown>) => { posao.push(p) },
      respondWith: (p: Promise<Response>) => { odgovor = p },
    })
    const res = await odgovor
    for (let i = 0; i < posao.length; i++) await posao[i]
    return res
  }
  const zahtev = (p: string, mode: string) => javi('fetch', {
    request: { method: 'GET', url: POREKLO + p, mode, headers: new Headers() },
  })
  return {
    instaliraj: async () => { await javi('install'); await javi('activate') },
    otvori: async (p: string) => (await zahtev(p, 'navigate'))!.text(),
    uzmi: async (p: string) => (await zahtev(p, 'cors'))!,
    uFokusu: () => javi('message', { data: { type: 'PROVERI_VERZIJU' } }),
  }
}

let server: Server
let kesevi: LazniKesevi
let worker: ReturnType<typeof pokreniWorker>

const chunkovi = (html: string) => [...html.matchAll(/\/_next\/static\/[\w./-]+?\.js/g)].map(m => m[0])

// Bez interneta: koju verziju svaka strana pokaže, i da li su joj tu svi chunk-ovi.
async function offline() {
  const bilo = server.preostalo
  server.preostalo = 0
  const verzije: Record<string, string> = {}
  for (const r of RUTE) {
    const html = await worker.otvori(r)
    verzije[r] = html.match(/build-(\w+)/)?.[1] ?? 'nema'
    for (const c of chunkovi(html)) {
      if (!(await worker.uzmi(c).catch(() => null))?.ok) verzije[r] += ' beo ekran'
    }
  }
  server.preostalo = bilo
  return verzije
}
const sveNa = (v: string) => Object.fromEntries(RUTE.map(r => [r, v]))

beforeEach(async () => {
  server = new Server()
  kesevi = new LazniKesevi()
  server.objavi('A')
  worker = pokreniWorker(server, kesevi)
  await worker.instaliraj()
})

describe('offline kopija', () => {
  it('posle prve posete ima sve strane', async () => {
    expect(await offline()).toEqual(sveNa('A'))
  })

  it('posle nove objave osveži sve strane, a ne samo otvorenu', async () => {
    server.objavi('B')
    await worker.otvori('/raspored')
    expect(await offline()).toEqual(sveNa('B'))
  })

  it('osveži se i kad se aplikacija samo vrati u prvi plan', async () => {
    server.objavi('B')
    await worker.uFokusu()
    expect(await offline()).toEqual(sveNa('B'))
  })

  it('ne skida ništa ponovo dok nema nove objave', async () => {
    server.zahtevi = []
    await worker.otvori('/raspored')
    await worker.uFokusu()
    expect(server.zahtevi).toEqual(['/raspored', '/raspored'])
  })

  it('uz novu objavu ne skida podatke ni ono što već ima', async () => {
    server.objavi('B')
    server.fajlovi.set('/raspored', server.fajlovi.get('/raspored')! + '<script src="/_next/static/chunks/zajednicki-A.js"></script>')
    server.zahtevi = []
    await worker.otvori('/raspored')
    expect(server.zahtevi.filter(z => z.startsWith('/data/') || z.includes('zajednicki-A'))).toEqual([])
  })

  it('kad veza pukne usred osvežavanja ostaje cela stara verzija, pa se kasnije dovrši', async () => {
    server.objavi('B')
    // Prekid posle svakog mogućeg broja zahteva: 1 otvaranje + 6 strana + 7 chunk-ova.
    for (let n = 1; n < 14; n++) {
      kesevi = new LazniKesevi()
      server.objavi('A')
      server.preostalo = Infinity
      worker = pokreniWorker(server, kesevi)
      await worker.instaliraj()
      server.objavi('B')
      server.preostalo = n
      await worker.otvori('/raspored')
      expect(await offline(), `prekid posle ${n}`).toEqual(sveNa('A'))
    }
    server.preostalo = Infinity
    await worker.otvori('/rokovi')
    expect(await offline()).toEqual(sveNa('B'))
  })

  it('strana otvorena pre objave i dalje ima svoje chunk-ove, a stariji se brišu', async () => {
    const stari = '/_next/static/chunks/rokovi-A.js'
    server.objavi('B')
    await worker.otvori('/raspored')
    expect((await worker.uzmi(stari)).ok).toBe(true)

    server.objavi('C')
    await worker.otvori('/raspored')
    const imena = await (await kesevi.open('fon-static-v2')).keys()
    expect(imena.filter(k => k.url.includes('-A.js'))).toEqual([])
    expect(imena.filter(k => k.url.includes('-B.js'))).toHaveLength(7)
    expect(await offline()).toEqual(sveNa('C'))
  })

  it('font koji pominje samo CSS preživi nove objave', async () => {
    const font = '/_next/static/media/jost.woff2'
    for (const v of ['A', 'B', 'C']) {
      server.objavi(v)
      server.fajlovi.set(font, 'font')
      await worker.uzmi(font)
      await worker.otvori('/raspored')
    }
    server.preostalo = 0
    expect((await worker.uzmi(font)).ok).toBe(true)
  })

  it('ne meša dve objave ako nova stigne usred osvežavanja', async () => {
    server.objavi('B')
    server.fajlovi.set('/deli', strana('/deli', 'C'))
    await worker.otvori('/raspored')
    expect(await offline()).toEqual(sveNa('A'))
  })

  it('telefon sa starim kešom: nov sw.js pri instalaciji osveži sve strane', async () => {
    // Zatečeno stanje: samo je /raspored nov, ostalo je od ranije.
    const shell = await kesevi.open('fon-shell-v2')
    await shell.delete('/_stanje')
    server.objavi('B')
    await shell.put('/raspored', new Response(strana('/raspored', 'B')))
    worker = pokreniWorker(server, kesevi)
    await worker.instaliraj()
    expect(await offline()).toEqual(sveNa('B'))
  })

  it('instalacija prolazi i bez interneta (notifikacije zavise od toga)', async () => {
    server.preostalo = 0
    worker = pokreniWorker(server, new LazniKesevi())
    await expect(worker.instaliraj()).resolves.toBeUndefined()
  })

  it('svaka strana iz spiska postoji u aplikaciji', () => {
    const spisak = KOD.match(/SHELL_ROUTES = \[(.+)\]/)![1].match(/\/\w*/g)!
    expect(spisak).toEqual(RUTE)
    for (const r of spisak) {
      const ima = ['app', 'app/(tabs)'].some(d => existsSync(new URL(`../${d}${r === '/' ? '' : r}/page.tsx`, import.meta.url)))
      expect(ima, r).toBe(true)
    }
  })
})
