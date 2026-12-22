// Pregled brojanja posetilaca (functions/api/stat.ts, lib/statistika.ts).
//
//   node --env-file=.env.local scripts/statistika.mjs        # poslednjih 14 dana
//   node --env-file=.env.local scripts/statistika.mjs 30     # poslednjih 30 dana
//
// Treba mu UPSTASH_REDIS_REST_URL i UPSTASH_REDIS_REST_TOKEN (isti kao za push).
// Samo čita, ništa ne menja.
import { pathToFileURL } from 'node:url'

const SUBS_KEY = 'push:subs'

// Dani unazad od danas (Beograd), najstariji prvi.
export function dani(broj, danas) {
  const out = []
  const d = new Date(`${danas}T12:00:00Z`)
  for (let i = broj - 1; i >= 0; i--) {
    const x = new Date(d)
    x.setUTCDate(d.getUTCDate() - i)
    out.push(x.toISOString().slice(0, 10))
  }
  return out
}

export function nedeljaOd(dan) {
  const d = new Date(`${dan}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
  return d.toISOString().slice(0, 10)
}

const broj = (h, polje) => Number(h?.[polje] ?? 0)

// Tabela po danu i povratak po nedelji prvog ulaska.
// po_danu: { 'YYYY-MM-DD': { novi: '3', ... } | null }
export function izvestaj(poDanu, pretplata) {
  const redovi = []
  const ukupno = { novi: 0, izabrao: 0, izabrao_prvi_dan: 0, vratio: 0, notifikacije: 0 }
  redovi.push('Dan          Novi  Izabrali (prvog dana)  Vratili se  Notifikacije')
  for (const [dan, h] of Object.entries(poDanu)) {
    for (const k of Object.keys(ukupno)) ukupno[k] += broj(h, k)
    redovi.push(
      `${dan}   ${String(broj(h, 'novi')).padStart(4)}  ` +
      `${String(broj(h, 'izabrao')).padStart(8)} (${broj(h, 'izabrao_prvi_dan')})`.padEnd(21) +
      `  ${String(broj(h, 'vratio')).padStart(10)}  ${String(broj(h, 'notifikacije')).padStart(12)}`
    )
  }
  redovi.push('')
  redovi.push(`Ukupno: ${ukupno.novi} novih, ${ukupno.izabrao} izabralo predmete (${ukupno.izabrao_prvi_dan} prvog dana), ` +
    `${ukupno.vratio} povrataka, ${ukupno.notifikacije} uključilo notifikacije.`)
  if (ukupno.novi) {
    redovi.push(`Od novih je ${Math.round((100 * ukupno.izabrao_prvi_dan) / ukupno.novi)}% izabralo predmete prvog dana.`)
  }
  if (pretplata != null) redovi.push(`Pretplaćenih na notifikacije sada: ${pretplata}.`)

  // Kohorta = nedelja prvog ulaska; za svaku nedelju posle nje: koliko telefona
  // iz kohorte se vratilo bar jednom (nedelja:<kohorta>).
  const kohorte = {}
  for (const [dan, h] of Object.entries(poDanu)) {
    const n = nedeljaOd(dan)
    for (const [polje, v] of Object.entries(h ?? {})) {
      if (polje === 'novi') {
        kohorte[n] ??= { velicina: 0, nedelje: {} }
        kohorte[n].velicina += Number(v)
      } else if (polje.startsWith('nedelja:')) {
        const k = polje.slice('nedelja:'.length)
        kohorte[k] ??= { velicina: 0, nedelje: {} }
        kohorte[k].nedelje[n] = (kohorte[k].nedelje[n] ?? 0) + Number(v)
      }
    }
  }
  const imena = Object.keys(kohorte).sort((a, b) => (a === 'pre' ? -1 : b === 'pre' ? 1 : a.localeCompare(b)))
  if (imena.length) {
    redovi.push('')
    redovi.push('Povratak po nedelji prvog ulaska (telefoni koji su se vratili bar jednom te nedelje):')
    for (const k of imena) {
      const { velicina, nedelje } = kohorte[k]
      const naziv = k === 'pre' ? 'od pre brojanja' : `od ${k} (${velicina} novih)`
      const delovi = Object.keys(nedelje).sort().map(n => `${n}: ${nedelje[n]}`)
      redovi.push(`  ${naziv}: ${delovi.length ? delovi.join(', ') : 'još niko'}`)
    }
  }
  return redovi.join('\n')
}

async function main() {
  const brojDana = Number(process.argv[2] ?? 14)
  if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) {
    console.error('Nedostaju UPSTASH_REDIS_REST_URL i UPSTASH_REDIS_REST_TOKEN (npr. u .env.local).')
    process.exit(1)
  }
  const { Redis } = await import('@upstash/redis')
  const redis = Redis.fromEnv()
  const danas = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Belgrade' }).format(new Date())
  const spisak = dani(brojDana, danas)
  const p = redis.pipeline()
  for (const d of spisak) p.hgetall(`stat:${d}`)
  p.hlen(SUBS_KEY)
  const rez = await p.exec()
  const poDanu = Object.fromEntries(spisak.map((d, i) => [d, rez[i] ?? {}]))
  console.log(izvestaj(poDanu, rez.at(-1)))
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()
