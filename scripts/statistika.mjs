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

// Dani se u Redisu čuvaju 400 dana (functions/api/stat.ts).
const CUVA_SE_DANA = 400

const plusDana = (dan, n) => {
  const d = new Date(`${dan}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

// Kohorte (ponedeljci) koje se pominju u ovim danima: nedelje sa novima i
// kohorte iz povrataka (nedelja:<kohorta>), bez "pre".
function kohorteIz(poDanu) {
  const k = new Set()
  for (const [dan, h] of Object.entries(poDanu)) {
    if (broj(h, 'novi')) k.add(nedeljaOd(dan))
    for (const polje of Object.keys(h ?? {})) {
      if (polje.startsWith('nedelja:') && polje !== 'nedelja:pre') k.add(polje.slice('nedelja:'.length))
    }
  }
  return [...k]
}

// Dani van perioda koje treba pročitati da bi se znala cela veličina svake
// kohorte (svih 7 dana njene nedelje). Dani stariji od čuvanja se ne traže.
export function daniZaKohorte(poDanu, danas) {
  const najstariji = plusDana(danas, -(CUVA_SE_DANA - 1))
  const out = []
  for (const k of kohorteIz(poDanu)) {
    for (let i = 0; i < 7; i++) {
      const dan = plusDana(k, i)
      if (dan > danas || dan < najstariji || dan in poDanu || out.includes(dan)) continue
      out.push(dan)
    }
  }
  return out.sort()
}

// Tabela po danu i povratak po nedelji prvog ulaska.
// poDanu: { 'YYYY-MM-DD': { novi: '3', ... } | null } za izabrani period;
// dodatniDani: isti oblik, dani van perioda (daniZaKohorte), samo za veličinu
// kohorti; danas: za kohorte čija je nedelja starija od čuvanja.
/** @param {string | null} [danas] */
export function izvestaj(poDanu, pretplata, dodatniDani = {}, danas = null) {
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
  // Veličina kohorte se računa iz cele njene nedelje (i dana van perioda), a
  // povratak samo iz dana u periodu.
  const kohorte = {}
  for (const [dan, h] of Object.entries({ ...dodatniDani, ...poDanu })) {
    if (!broj(h, 'novi')) continue
    const n = nedeljaOd(dan)
    kohorte[n] ??= { velicina: 0, nedelje: {} }
    kohorte[n].velicina += broj(h, 'novi')
  }
  for (const [dan, h] of Object.entries(poDanu)) {
    const n = nedeljaOd(dan)
    for (const [polje, v] of Object.entries(h ?? {})) {
      if (polje.startsWith('nedelja:')) {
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
      const istekla = danas && k < plusDana(danas, -(CUVA_SE_DANA - 1))
      const naziv = k === 'pre' ? 'od pre brojanja'
        : istekla ? `od ${k} (broj novih više nije sačuvan)` : `od ${k} (${velicina} novih)`
      const delovi = Object.keys(nedelje).sort().map(n => `${n}: ${nedelje[n]}`)
      redovi.push(`  ${naziv}: ${delovi.length ? delovi.join(', ') : 'još niko'}`)
    }
  }
  return redovi.join('\n')
}

// Nazivi za izveštaj; ključevi su iz lib/ekrani.ts.
const NAZIV_EKRANA = {
  'pocetna': 'Početna (izbor grupe)',
  'izborni': 'Izbor predmeta',
  'raspored-sedmica': 'Raspored, sedmica',
  'raspored-lista': 'Raspored, lista',
  'rokovi-kalendar': 'Rokovi, kalendar',
  'rokovi-lista': 'Rokovi, lista',
  'preneseni': 'Preneseni',
  'deli': 'Tuđi podeljen raspored',
}
const NAZIV_RADNJE = {
  'izvoz-slika-raspored': 'Izvoz slike rasporeda',
  'izvoz-kalendar-raspored': 'Izvoz rasporeda u kalendar',
  'izvoz-slika-rokovi': 'Izvoz slike rokova',
  'izvoz-kalendar-rokovi': 'Izvoz rokova u kalendar',
  'deli-link': 'Podeli raspored (link)',
  'notifikacije-meni': 'Otvoreno zvonce',
  'povratna-info': 'Otvoren utisak/greška',
}

const trajanje = s => (s < 60 ? `${Math.round(s)} s` : `${Math.floor(s / 60)} min ${String(Math.round(s % 60)).padStart(2, '0')} s`)

// Ekrani i radnje za ceo period. "Telefona" je zbir po danima (isti telefon
// dva dana su dva), pa je udeo = telefona / dnevnih poseta (novi + vratili se).
export function izvestajEkrana(poDanu) {
  const ekrani = {}
  const radnje = {}
  let posete = 0
  for (const h of Object.values(poDanu)) {
    posete += broj(h, 'novi') + broj(h, 'vratio')
    for (const [polje, v] of Object.entries(h ?? {})) {
      const [vrsta, ime] = polje.split(':')
      if (vrsta === 'radnja') radnje[ime] = (radnje[ime] ?? 0) + Number(v)
      else if (vrsta === 'ekran' || vrsta === 'telefona' || vrsta === 'sekunde') {
        ekrani[ime] ??= { ekran: 0, telefona: 0, sekunde: 0 }
        ekrani[ime][vrsta] += Number(v)
      }
    }
  }
  const imena = Object.keys(ekrani).sort((a, b) => ekrani[b].ekran - ekrani[a].ekran)
  if (!imena.length && !Object.keys(radnje).length) return ''
  const redovi = ['', 'Ekrani (otvaranja, telefona po danu, udeo dnevnih poseta, prosečno vreme po otvaranju):']
  for (const k of imena) {
    const e = ekrani[k]
    const udeo = posete ? `${Math.round((100 * e.telefona) / posete)}%` : '-'
    const prosek = e.ekran ? trajanje(e.sekunde / e.ekran) : '-'
    redovi.push(`  ${(NAZIV_EKRANA[k] ?? k).padEnd(24)} ${String(e.ekran).padStart(6)}  ${String(e.telefona).padStart(6)}  ${udeo.padStart(4)}  ${prosek}`)
  }
  const r = Object.keys(radnje).sort((a, b) => radnje[b] - radnje[a])
  if (r.length) {
    redovi.push('', 'Radnje (koliko puta):')
    for (const k of r) redovi.push(`  ${(NAZIV_RADNJE[k] ?? k).padEnd(28)} ${String(radnje[k]).padStart(6)}`)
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
  const dodatni = daniZaKohorte(poDanu, danas)
  let dodatniDani = {}
  if (dodatni.length) {
    const q = redis.pipeline()
    for (const d of dodatni) q.hgetall(`stat:${d}`)
    const r2 = await q.exec()
    dodatniDani = Object.fromEntries(dodatni.map((d, i) => [d, r2[i] ?? {}]))
  }
  console.log(izvestaj(poDanu, rez.at(-1), dodatniDani, danas))
  const ekrani = izvestajEkrana(poDanu)
  if (ekrani) console.log(ekrani)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()
