// Pregled brojanja posetilaca (functions/api/stat.ts, lib/statistika.ts).
//
//   node --env-file=.env.local scripts/statistika.mjs        # poslednjih 14 dana
//   node --env-file=.env.local scripts/statistika.mjs 30     # poslednjih 30 dana
//   node --env-file=.env.local scripts/statistika.mjs 30 --json   # isto to, za stranu
//
// Lepši pregled istih brojeva u pregledaču je u scripts/statistika-strana/ i
// pokreće baš ovu skriptu sa --json, pa se čitanje i računanje pišu samo ovde.
//
// Treba mu UPSTASH_REDIS_REST_URL i UPSTASH_REDIS_REST_TOKEN (isti kao za push).
// Samo čita, ništa ne menja.
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { izvestajKoraka, zbirKoraka } from './koraci.mjs'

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

// Dani od ponedeljka do početka perioda, da i prva nedelja u pregledu godina
// bude cela, a ne samo od dana kad period počinje.
export function daniDoPonedeljka(prviDan, danas) {
  const najstariji = plusDana(danas, -(CUVA_SE_DANA - 1))
  const out = []
  for (let d = nedeljaOd(prviDan); d < prviDan; d = plusDana(d, 1)) if (d >= najstariji) out.push(d)
  return out
}

// Povratak po nedelji prvog ulaska, "pre" prvo pa po datumu. Kohorta = nedelja
// prvog ulaska; za svaku nedelju posle nje: koliko telefona iz kohorte se
// vratilo bar jednom (nedelja:<kohorta>). Veličina kohorte se računa iz cele
// njene nedelje (i dana van perioda), a povratak samo iz dana u periodu.
/** @param {string | null} [danas] */
export function zbirPovratka(poDanu, dodatniDani = {}, danas = null) {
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
  return Object.keys(kohorte)
    .sort((a, b) => (a === 'pre' ? -1 : b === 'pre' ? 1 : a.localeCompare(b)))
    .map(kohorta => ({
      kohorta,
      ...kohorte[kohorta],
      // Nedelja starija od čuvanja: broj novih se više ne zna.
      istekla: Boolean(danas && kohorta !== 'pre' && kohorta < plusDana(danas, -(CUVA_SE_DANA - 1))),
    }))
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

  const kohorte = zbirPovratka(poDanu, dodatniDani, danas)
  if (kohorte.length) {
    redovi.push('')
    redovi.push('Povratak po nedelji prvog ulaska (telefoni koji su se vratili bar jednom te nedelje):')
    for (const { kohorta: k, velicina, nedelje, istekla } of kohorte) {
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
  'ponuda-notifikacija': 'Ponuđene notifikacije',
  'ponuda-notifikacija-da': 'Uključene iz ponude',
  'ponuda-instalacija': 'Ponuđen početni ekran',
}

const trajanje = s => (s < 60 ? `${Math.round(s)} s` : `${Math.floor(s / 60)} min ${String(Math.round(s % 60)).padStart(2, '0')} s`)

// Ekrani i radnje za ceo period, od najčešćeg. "Telefona" je zbir po danima
// (isti telefon dva dana su dva), pa je udeo = telefona / dnevnih poseta (novi +
// vratili se).
export function zbirEkrana(poDanu) {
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
  return {
    posete,
    ekrani: Object.keys(ekrani).sort((a, b) => ekrani[b].ekran - ekrani[a].ekran)
      .map(k => ({ naziv: NAZIV_EKRANA[k] ?? k, otvaranja: ekrani[k].ekran, telefona: ekrani[k].telefona, sekunde: ekrani[k].sekunde })),
    radnje: Object.keys(radnje).sort((a, b) => radnje[b] - radnje[a])
      .map(k => ({ naziv: NAZIV_RADNJE[k] ?? k, broj: radnje[k] })),
  }
}

export function izvestajEkrana(poDanu) {
  const { posete, ekrani, radnje } = zbirEkrana(poDanu)
  if (!ekrani.length && !radnje.length) return ''
  const redovi = ['', 'Ekrani (otvaranja, telefona po danu, udeo dnevnih poseta, prosečno vreme po otvaranju):']
  for (const e of ekrani) {
    const udeo = posete ? `${Math.round((100 * e.telefona) / posete)}%` : '-'
    const prosek = e.otvaranja ? trajanje(e.sekunde / e.otvaranja) : '-'
    redovi.push(`  ${e.naziv.padEnd(24)} ${String(e.otvaranja).padStart(6)}  ${String(e.telefona).padStart(6)}  ${udeo.padStart(4)}  ${prosek}`)
  }
  if (radnje.length) {
    redovi.push('', 'Radnje (koliko puta):')
    for (const r of radnje) redovi.push(`  ${r.naziv.padEnd(28)} ${String(r.broj).padStart(6)}`)
  }
  return redovi.join('\n')
}

const GODINE = ['1', '2', '3', '4']
const udeo = (n, od) => (od ? `${Math.round((100 * n) / od)}%` : '-')

// Telefoni po godini studija, po nedeljama. Telefon javi godinu jednom
// nedeljno, pa je broj za jednu nedelju broj telefona. Nedelje se zato ne
// sabiraju: isti telefon bi se brojao više puta.
// poDanu: svi dani, i oni pre perioda (daniDoPonedeljka).
export function zbirGodina(poDanu) {
  const nedelje = {}
  for (const [dan, h] of Object.entries(poDanu)) {
    for (const g of GODINE) {
      const v = broj(h, `godina:${g}`)
      if (!v) continue
      const n = (nedelje[nedeljaOd(dan)] ??= {})
      n[g] = (n[g] ?? 0) + v
    }
  }
  return Object.keys(nedelje).sort().map(nedelja => {
    const godine = Object.fromEntries(GODINE.map(g => [g, nedelje[nedelja][g] ?? 0]))
    return { nedelja, godine, ukupno: Object.values(godine).reduce((z, n) => z + n, 0) }
  })
}

export function izvestajGodina(poDanu, danas) {
  const nedelje = zbirGodina(poDanu)
  if (!nedelje.length) return ''
  const redovi = ['', 'Telefoni po godini studija (svaki jednom nedeljno; nedelje se ne sabiraju):']
  for (const { nedelja: n, godine, ukupno } of nedelje) {
    const delovi = GODINE.map(g => `${g}. god. ${godine[g]} (${udeo(godine[g], ukupno)})`)
    redovi.push(`  od ${n}${n === nedeljaOd(danas) ? ' (u toku)' : ''}: ${delovi.join(', ')}, ukupno ${ukupno}`)
  }
  return redovi.join('\n')
}

const NAZIV_UREDJAJA = {
  'ios:app': 'iPhone, na početnom ekranu',
  'ios:web': 'iPhone, u browseru',
  'android:app': 'Android, instalirana',
  'android:web': 'Android, u browseru',
  'racunar:app': 'Računar, instalirana',
  'racunar:web': 'Računar, u browseru',
}

// Koliko uređaja od koliko ima uključene notifikacije, po nedeljama. Uređaj se
// javi jednom nedeljno, pa ni ove nedelje ne smeju da se sabiraju. "ukljucio" je
// već među "ne" te nedelje, pa se samo prebaci u uključene.
// poDanu: svi dani, i oni pre perioda (daniDoPonedeljka).
export function zbirUredjaja(poDanu) {
  const nedelje = {}
  for (const [dan, h] of Object.entries(poDanu)) {
    for (const u of Object.keys(NAZIV_UREDJAJA)) {
      const da = broj(h, `uredjaj:${u}:da`)
      const ne = broj(h, `uredjaj:${u}:ne`)
      const naknadno = broj(h, `ukljucio:${u}`)
      if (!da && !ne && !naknadno) continue
      const x = ((nedelje[nedeljaOd(dan)] ??= {})[u] ??= { n: 0, notif: 0 })
      x.n += da + ne
      x.notif += da + naknadno
    }
  }
  return Object.keys(nedelje).sort().map(nedelja => {
    const uredjaji = Object.entries(NAZIV_UREDJAJA).filter(([u]) => nedelje[nedelja][u])
      .map(([u, naziv]) => {
        const { n, notif } = nedelje[nedelja][u]
        return { uredjaj: u, naziv, n, notif: Math.min(n, notif) }
      })
    const zbir = (polje, samo = () => true) => uredjaji.filter(samo).reduce((z, x) => z + x[polje], 0)
    return {
      nedelja, uredjaji,
      ukupno: zbir('n'),
      notif: zbir('notif'),
      instalirana: zbir('n', x => x.uredjaj.endsWith(':app')),
    }
  })
}

export function izvestajUredjaja(poDanu, danas) {
  const nedelje = zbirUredjaja(poDanu)
  if (!nedelje.length) return ''
  const redovi = ['', 'Uključene notifikacije od svih uređaja sa izabranom godinom (svaki jednom nedeljno; nedelje se ne sabiraju):']
  for (const { nedelja, uredjaji, ukupno, notif, instalirana } of nedelje) {
    redovi.push(`  od ${nedelja}${nedelja === nedeljaOd(danas) ? ' (u toku)' : ''}: ${notif} od ${ukupno} (${udeo(notif, ukupno)}), instaliranu aplikaciju koristi ${instalirana}`)
    for (const u of uredjaji) redovi.push(`    ${u.naziv.padEnd(28)} ${String(u.notif).padStart(5)} od ${String(u.n).padStart(5)}  ${udeo(u.notif, u.n).padStart(4)}`)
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
// zbirovi: endpoint i ključevi ne izlaze odavde.
// pretplate: vrednosti iz push:subs; programi: { '1': { A1: 'ISiT', ... }, ... }.
export function zbirPretplata(pretplate, programi = {}) {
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
  return { ukupno: pretplate.length, poGodini, bezGodine, predmeti: poBroju(predmeti), saPredmetima, saDodatim }
}

const poBroju = o => Object.entries(o).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'sr', { numeric: true }))

export function izvestajPretplata(pretplate, programi = {}) {
  if (!pretplate.length) return ''
  const { ukupno, poGodini, bezGodine, predmeti: spisak, saPredmetima, saDodatim } = zbirPretplata(pretplate, programi)
  const poznato = ukupno - bezGodine
  const redovi = ['', `Uređaji sa uključenim notifikacijama (${ukupno}), udeo od ${poznato} sa poznatom godinom:`]
  for (const g of GODINE) {
    const { n, isit, mio } = poGodini[g]
    const smer = isit || mio ? `   ISiT ${isit}, MiO ${mio}${n > isit + mio ? `, bez smera ${n - isit - mio}` : ''}` : ''
    redovi.push(`  ${g}. godina ${String(n).padStart(5)}  ${udeo(n, poznato).padStart(4)}${smer}`)
  }
  if (bezGodine) redovi.push(`  nepoznato ${String(bezGodine).padStart(5)}        (uključili pre nego što se godina pamtila)`)

  redovi.push('', 'Grupe:')
  for (const g of GODINE) {
    const grupe = poBroju(poGodini[g].grupe)
    if (grupe.length) redovi.push(`  ${g}. godina: ${grupe.map(([ime, n]) => `${ime} ${n}`).join(', ')}`)
  }
  if (spisak.length) {
    redovi.push('', `Najčešće izabrani predmeti (udeo od ${saPredmetima} uređaja koji su izabrali predmete):`)
    for (const [ime, n] of spisak.slice(0, NAJVISE_U_SPISKU)) {
      redovi.push(`  ${String(n).padStart(4)}  ${udeo(n, saPredmetima).padStart(4)}  ${ime}`)
    }
  }
  if (saDodatim) redovi.push('', `Termine iz drugih grupa ili godina dodalo je ${saDodatim} uređaja.`)
  return redovi.join('\n')
}

// Sve za stranu (scripts/statistika-strana/), isti zbirovi kao u izveštaju. Samo
// brojevi i nazivi: strani ne treba ništa o pojedinačnoj pretplati.
export function zaStranu({ poDanu, dodatniDani, daniNedelje, pretplate, programi, danas }) {
  const { poGodini, ...ostalo } = zbirPretplata(pretplate, programi)
  return {
    danas,
    // prazan: dan bez ijednog upisa, da strana ne crta nulu za dan kad se nije brojalo.
    dani: Object.entries(poDanu).map(([dan, h]) => ({
      dan,
      prazan: !Object.keys(h ?? {}).length,
      novi: broj(h, 'novi'),
      vratio: broj(h, 'vratio'),
      izabrao: broj(h, 'izabrao'),
      izabraoPrvogDana: broj(h, 'izabrao_prvi_dan'),
      notifikacije: broj(h, 'notifikacije'),
    })),
    // null dok nema nijednog koraka.
    koraci: zbirKoraka(poDanu),
    povratak: zbirPovratka(poDanu, dodatniDani, danas),
    ekrani: zbirEkrana(poDanu),
    godine: zbirGodina({ ...daniNedelje, ...poDanu }),
    uredjaji: zbirUredjaja({ ...daniNedelje, ...poDanu }),
    pretplate: {
      ...ostalo,
      // Sve grupe iz rasporeda, i one bez ijedne pretplate.
      poGodini: GODINE.map(g => {
        const { n, isit, mio, grupe } = poGodini[g]
        const imena = [...new Set([...Object.keys(programi[g] ?? {}), ...Object.keys(grupe)])]
          .sort((a, b) => a.localeCompare(b, 'sr', { numeric: true }))
        return {
          godina: g, n, isit, mio,
          grupe: imena.map(ime => {
            const program = programi[g]?.[ime]
            return { ime, n: grupe[ime] ?? 0, smer: program ? (ISIT.has(program) ? 'ISiT' : 'MiO') : null }
          }),
        }
      }),
    },
  }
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
  p.hvals(SUBS_KEY)
  const rez = await p.exec()
  const poDanu = Object.fromEntries(spisak.map((d, i) => [d, rez[i] ?? {}]))
  const zaKohorte = daniZaKohorte(poDanu, danas)
  const doPonedeljka = daniDoPonedeljka(spisak[0], danas)
  const dodatni = [...new Set([...zaKohorte, ...doPonedeljka])]
  let vanPerioda = {}
  if (dodatni.length) {
    const q = redis.pipeline()
    for (const d of dodatni) q.hgetall(`stat:${d}`)
    const r2 = await q.exec()
    vanPerioda = Object.fromEntries(dodatni.map((d, i) => [d, r2[i] ?? {}]))
  }
  const samo = lista => Object.fromEntries(lista.map(d => [d, vanPerioda[d]]))
  const pretplate = rez.at(-1) ?? []
  const programi = await programiGrupa()
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(zaStranu({
      poDanu, dodatniDani: samo(zaKohorte), daniNedelje: samo(doPonedeljka), pretplate, programi, danas,
    })))
    return
  }
  for (const deo of [
    izvestaj(poDanu, pretplate.length, samo(zaKohorte), danas),
    izvestajKoraka(poDanu),
    izvestajEkrana(poDanu),
    izvestajGodina({ ...samo(doPonedeljka), ...poDanu }, danas),
    izvestajUredjaja({ ...samo(doPonedeljka), ...poDanu }, danas),
    izvestajPretplata(pretplate, programi),
  ]) if (deo) console.log(deo)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()
