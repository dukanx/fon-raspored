// Strana za pregled statistike, samo na ovom računaru.
//
//   npm run statistika:strana        # pa otvori adresu koju ispiše
//
// Pregledač ne sme da dobije ključeve baze, a ne može ni da pokrene skriptu.
// Zato ovaj mali server stoji između: na /api/podaci pokrene
// scripts/statistika.mjs sa --json i vrati gotove zbirove. Ključevi ostaju u
// okruženju ovog procesa. Kad se promeni odakle skripta čita, ovde se ništa ne
// menja.
//
// Sluša samo na 127.0.0.1, pa ga drugi uređaji na mreži ne vide.
import { createServer } from 'node:http'
import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'

const PORT = Number(process.env.STATISTIKA_PORT ?? 4599)
const SKRIPTA = fileURLToPath(new URL('../statistika.mjs', import.meta.url))
const NAJVISE_DANA = 400

// Jedino ovo može da se otvori; putanja iz zahteva se nikad ne čita sa diska.
const FAJLOVI = {
  '/': ['./strana.html', 'text/html'],
  '/strana.css': ['./strana.css', 'text/css'],
  '/strana.js': ['./strana.js', 'text/javascript'],
  '/logo.svg': ['../../public/logo.svg', 'image/svg+xml'],
}

// Strana sme da učita samo svoje fajlove i font (Jost, kao u aplikaciji).
const ZAGLAVLJA = {
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; connect-src 'self'; img-src 'self'; " +
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; " +
    "base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
}

/** @param {string | null} [tekst] */
export function brojDana(tekst) {
  if (!/^\d{1,3}$/.test(tekst ?? '')) return null
  const n = Number(tekst)
  return n >= 1 && n <= NAJVISE_DANA ? n : null
}

// Slušanje na 127.0.0.1 ne brani od tuđeg sajta otvorenog u istom pregledaču:
// njegova adresa može da se preusmeri na ovaj računar. Tada u Host stoji ime
// tog sajta, pa se takav zahtev odbija.
/** @param {string | undefined} host @param {number} port */
export function svojHost(host, port) {
  return host === `localhost:${port}` || host === `127.0.0.1:${port}`
}

/** @param {number} dana @returns {Promise<string>} */
function izSkripte(dana) {
  return new Promise((resolve, reject) => {
    execFile(process.execPath, [SKRIPTA, String(dana), '--json'], { maxBuffer: 64 * 1024 * 1024 }, (e, stdout, stderr) => {
      if (e) reject(new Error(stderr.trim() || e.message))
      else resolve(stdout)
    })
  })
}

export function napraviServer(citaj = izSkripte) {
  const server = createServer(async (req, res) => {
    const posalji = (status, tip, telo) => {
      res.writeHead(status, { ...ZAGLAVLJA, 'Content-Type': `${tip}; charset=utf-8` })
      res.end(telo)
    }
    const adresa = server.address()
    const port = typeof adresa === 'object' && adresa ? adresa.port : PORT
    if (!svojHost(req.headers.host, port)) return posalji(403, 'text/plain', 'Samo sa ovog računara.')
    if (req.method !== 'GET') return posalji(405, 'text/plain', 'Samo čitanje.')

    const url = new URL(req.url ?? '/', 'http://localhost')
    if (url.pathname === '/api/podaci') {
      const dana = brojDana(url.searchParams.get('dana'))
      if (!dana) return posalji(400, 'application/json', JSON.stringify({ greska: `Broj dana ide od 1 do ${NAJVISE_DANA}.` }))
      try {
        return posalji(200, 'application/json', await citaj(dana))
      } catch (e) {
        const poruka = e instanceof Error ? e.message : String(e)
        console.error(poruka)
        return posalji(500, 'application/json', JSON.stringify({ greska: 'Skripta nije uspela da pročita brojeve. Razlog piše u terminalu.' }))
      }
    }
    const fajl = Object.hasOwn(FAJLOVI, url.pathname) ? FAJLOVI[url.pathname] : null
    if (!fajl) return posalji(404, 'text/plain', 'Nema te strane.')
    return posalji(200, fajl[1], await readFile(new URL(fajl[0], import.meta.url)))
  })
  return server
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const server = napraviServer()
  server.on('error', e => {
    console.error('code' in e && e.code === 'EADDRINUSE'
      ? `Port ${PORT} je zauzet. Strana je možda već pokrenuta: http://localhost:${PORT}`
      : e.message)
    process.exit(1)
  })
  server.listen(PORT, '127.0.0.1', () => {
    console.log(`Statistika: http://localhost:${PORT}\nZa kraj: Ctrl+C`)
  })
}
