// Pregled brojanja posetilaca (functions/api/stat.ts, lib/statistika.ts).
//
//   node --env-file=.env.local scripts/statistika.mjs        # poslednjih 14 dana
//   node --env-file=.env.local scripts/statistika.mjs 30     # poslednjih 30 dana
//
// Brojevi su u Cloudflare D1 i čitaju se preko wrangler-a: jednom treba
// `npx wrangler login`. Pretplate, i brojevi od pre prelaska na D1, su u
// Redisu, pa treba i UPSTASH_REDIS_REST_URL i UPSTASH_REDIS_REST_TOKEN (isti kao
// za push). Samo čita, ništa ne menja.
import { execSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'

const SUBS_KEY = 'push:subs'
const BAZA = 'fon-raspored-statistika'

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

// Pregled ne ide dalje od 400 dana unazad; toliko Redis čuva dane od pre D1.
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

// Dani od ponedeljka do početka perioda, da i prva nedelja u pregledu godina
// bude cela, a ne samo od dana kad period počinje.
export function daniDoPonedeljka(prviDan, danas) {
  const najstariji = plusDana(danas, -(CUVA_SE_DANA - 1))
  const out = []
  for (let d = nedeljaOd(prviDan); d < prviDan; d = plusDana(d, 1)) if (d >= najstariji) out.push(d)
  return out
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
  'github-link': 'Klik na GitHub link',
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

const GODINE = ['1', '2', '3', '4']
const udeo = (n, od) => (od ? `${Math.round((100 * n) / od)}%` : '-')

// Telefoni po godini studija, po nedeljama. Telefon javi godinu jednom
// nedeljno, pa je broj za jednu nedelju broj telefona. Nedelje se zato ne
// sabiraju: isti telefon bi se brojao više puta.
// poDanu: svi dani, i oni pre perioda (daniDoPonedeljka).
export function izvestajGodina(poDanu, danas) {
  const nedelje = {}
  for (const [dan, h] of Object.entries(poDanu)) {
    for (const g of GODINE) {
      const v = broj(h, `godina:${g}`)
      if (!v) continue
      const n = (nedelje[nedeljaOd(dan)] ??= {})
      n[g] = (n[g] ?? 0) + v
    }
  }
  const imena = Object.keys(nedelje).sort()
  if (!imena.length) return ''
  const redovi = ['', 'Telefoni po godini studija (svaki jednom nedeljno; nedelje se ne sabiraju):']
  for (const n of imena) {
    const ukupno = GODINE.reduce((z, g) => z + (nedelje[n][g] ?? 0), 0)
    const delovi = GODINE.map(g => `${g}. god. ${nedelje[n][g] ?? 0} (${udeo(nedelje[n][g] ?? 0, ukupno)})`)
    redovi.push(`  od ${n}${n === nedeljaOd(danas) ? ' (u toku)' : ''}: ${delovi.join(', ')}, ukupno ${ukupno}`)
  }
  return redovi.join('\n')
}

// Moduli ISiT-a (isti spisak kao ISIT_MODULES u lib/schedule.ts); svi ostali
// programi su MiO.
const ISIT = new Set([
  'ISiT', 'Informacione tehnologije', 'Informacioni sistemi', 'Informaciono inženjerstvo',
  'Poslovna analitika', 'Softversko inženjerstvo', 'Tehnologije elektronskog poslovanja',
])
const NAJVISE_U_SPISKU = 15

// Ko ima uključene notifikacije: godina, smer, grupe i izabrani predmeti. Samo
// zbirovi, endpoint i ključevi se ne ispisuju.
// pretplate: vrednosti iz push:subs; programi: { '1': { A1: 'ISiT', ... }, ... }.
export function izvestajPretplata(pretplate, programi = {}) {
  if (!pretplate.length) return ''
  const poGodini = Object.fromEntries(GODINE.map(g => [g, { n: 0, isit: 0, mio: 0, grupe: {} }]))
  const predmeti = {}
  let bezGodine = 0
  let saPredmetima = 0
  let saDodatim = 0
  for (const zapis of pretplate) {
    const s = procitaj(zapis)
    const g = poGodini[s.godina]
    if (g) {
      g.n++
      if (s.grupa) g.grupe[s.grupa] = (g.grupe[s.grupa] ?? 0) + 1
      const program = programi[s.godina]?.[s.grupa]
      if (program) g[ISIT.has(program) ? 'isit' : 'mio']++
    } else bezGodine++
    if (Array.isArray(s.predmeti) && s.predmeti.length) {
      saPredmetima++
      for (const p of new Set(s.predmeti)) predmeti[p] = (predmeti[p] ?? 0) + 1
    }
    if (Array.isArray(s.dodati) && s.dodati.length) saDodatim++
  }
  const poznato = pretplate.length - bezGodine
  const redovi = ['', `Uređaji sa uključenim notifikacijama (${pretplate.length}), udeo od ${poznato} sa poznatom godinom:`]
  for (const g of GODINE) {
    const { n, isit, mio } = poGodini[g]
    const smer = isit || mio ? `   ISiT ${isit}, MiO ${mio}${n > isit + mio ? `, bez smera ${n - isit - mio}` : ''}` : ''
    redovi.push(`  ${g}. godina ${String(n).padStart(5)}  ${udeo(n, poznato).padStart(4)}${smer}`)
  }
  if (bezGodine) redovi.push(`  nepoznato ${String(bezGodine).padStart(5)}        (uključili pre nego što se godina pamtila)`)

  const poBroju = o => Object.entries(o).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'sr', { numeric: true }))
  redovi.push('', 'Grupe:')
  for (const g of GODINE) {
    const grupe = poBroju(poGodini[g].grupe)
    if (grupe.length) redovi.push(`  ${g}. godina: ${grupe.map(([ime, n]) => `${ime} ${n}`).join(', ')}`)
  }
  const spisak = poBroju(predmeti)
  if (spisak.length) {
    redovi.push('', `Najčešće izabrani predmeti (udeo od ${saPredmetima} uređaja koji su izabrali predmete):`)
    for (const [ime, n] of spisak.slice(0, NAJVISE_U_SPISKU)) {
      redovi.push(`  ${String(n).padStart(4)}  ${udeo(n, saPredmetima).padStart(4)}  ${ime}`)
    }
  }
  if (saDodatim) redovi.push('', `Termine iz drugih grupa ili godina dodalo je ${saDodatim} uređaja.`)
  return redovi.join('\n')
}

// Upstash klijent sam pročita JSON, ali star ili pokvaren zapis ume da ostane tekst.
function procitaj(zapis) {
  if (typeof zapis !== 'string') return zapis ?? {}
  try { return JSON.parse(zapis) ?? {} } catch { return {} }
}

// Grupa -> program za svaku godinu, iz objavljenog rasporeda. Bez fajla
// pregled samo ne piše smer.
async function programiGrupa() {
  const out = {}
  for (const g of GODINE) {
    try {
      const { groups } = JSON.parse(await readFile(new URL(`../public/data/${g}god.json`, import.meta.url), 'utf8'))
      out[g] = Object.fromEntries(Object.entries(groups).map(([ime, v]) => [ime, v.program]))
    } catch { /* bez smera za tu godinu */ }
  }
  return out
}

// Redovi iz D1 (dan, polje, broj) u isti oblik kao Redis hash-evi po danu.
/** @returns {Record<string, Record<string, number>>} */
export function poDanima(redovi) {
  const out = {}
  for (const { dan, polje, broj: n } of redovi) (out[dan] ??= {})[polje] = Number(n)
  return out
}

// Zbir istog dana iz dva izvora. Svaki događaj je upisan samo u jedan (do
// prelaska u Redis, posle u D1), pa se dan prelaska sabira, a ništa se ne duplira.
export function saberi(a, b) {
  const out = { ...a }
  for (const [polje, v] of Object.entries(b ?? {})) out[polje] = Number(out[polje] ?? 0) + Number(v)
  return out
}

// `wrangler ... --json` vraća [{ results: [...] }].
export function redoviIz(izlaz) {
  return JSON.parse(izlaz).flatMap(r => r.results ?? [])
}

// Svi dani odjednom, jer je svako pokretanje wrangler-a sporo. BETWEEN umesto >=,
// jer je > poseban znak u Windows terminalu.
function izD1(od, danas) {
  const sql = `SELECT dan, polje, broj FROM stat WHERE dan BETWEEN '${od}' AND '${danas}'`
  try {
    return poDanima(redoviIz(execSync(
      `npx --yes wrangler@4 d1 execute ${BAZA} --remote --json --command "${sql}"`,
      { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] },
    )))
  } catch (e) {
    console.error(`Ne mogu da pročitam D1 bazu ${BAZA}. Ako nisi prijavljen: npx wrangler login\n`)
    console.error(e.stdout || e.stderr || e.message)
    process.exit(1)
  }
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
  const d1 = izD1(plusDana(danas, -(CUVA_SE_DANA - 1)), danas)
  const p = redis.pipeline()
  for (const d of spisak) p.hgetall(`stat:${d}`)
  p.hvals(SUBS_KEY)
  const rez = await p.exec()
  const poDanu = Object.fromEntries(spisak.map((d, i) => [d, saberi(rez[i], d1[d])]))
  const zaKohorte = daniZaKohorte(poDanu, danas)
  const doPonedeljka = daniDoPonedeljka(spisak[0], danas)
  const dodatni = [...new Set([...zaKohorte, ...doPonedeljka])]
  let vanPerioda = {}
  if (dodatni.length) {
    const q = redis.pipeline()
    for (const d of dodatni) q.hgetall(`stat:${d}`)
    const r2 = await q.exec()
    vanPerioda = Object.fromEntries(dodatni.map((d, i) => [d, saberi(r2[i], d1[d])]))
  }
  const samo = lista => Object.fromEntries(lista.map(d => [d, vanPerioda[d]]))
  const pretplate = rez.at(-1) ?? []
  for (const deo of [
    izvestaj(poDanu, pretplate.length, samo(zaKohorte), danas),
    izvestajEkrana(poDanu),
    izvestajGodina({ ...samo(doPonedeljka), ...poDanu }, danas),
    izvestajPretplata(pretplate, await programiGrupa()),
  ]) if (deo) console.log(deo)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()
