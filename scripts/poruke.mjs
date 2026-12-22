// Tekst notifikacije o novim rokovima (send_push.mjs new). Čista logika bez
// mreže, da bi se testirala (scripts/poruke.test.ts).
//
// Rokovi istog tipa iz jednog prolaza scraper-a idu u jednu notifikaciju, a
// tekst kaže kad je prijava: FON zna da objavi više rokova odjednom (prvi i
// drugi kolokvijum), a "novi" bi zvučalo pogrešno kad se rok uhvati kasnije.

const VRSTA = { ispit: 'ispita', kolokvijum: 'kolokvijuma' }

// "05.11.2026." -> [5, 11]
const danMesec = s => s.split('.').slice(0, 2).map(Number)

// Najviše tri predmeta po imenu, ostali kao broj: "A, B, C i još 2". Isto u
// porukama o izmeni rasporeda nastave (ciljanje.mjs) i o izmeni roka.
export const NAJVISE_NAVEDENIH = 3

export function spisak(nazivi) {
  const navedeni = nazivi.slice(0, NAJVISE_NAVEDENIH).join(', ')
  const ostalo = nazivi.length - NAJVISE_NAVEDENIH
  return ostalo > 0 ? `${navedeni} i još ${ostalo}` : navedeni
}

// ["05.11.2026.", "08.11.2026."] -> "5-8. 11.", a preko meseca "30. 11. - 2. 12."
export function opsegPrijave(datumi) {
  const [d1, m1] = danMesec(datumi[0])
  const [d2, m2] = danMesec(datumi[datumi.length - 1])
  if (datumi.length === 1 || (d1 === d2 && m1 === m2)) return `${d1}. ${m1}.`
  return m1 === m2 ? `${d1}-${d2}. ${m1}.` : `${d1}. ${m1}. - ${d2}. ${m2}.`
}

// ["Prvi zimski kolokvijum 2026/27", "Drugi zimski kolokvijum 2026/27"]
//   -> "Prvi i drugi zimski kolokvijum 2026/27"
// Zajednički kraj naziva se piše jednom; bez zajedničkog kraja nazivi se nabrajaju.
export function spojiNazive(nazivi) {
  if (nazivi.length === 1) return nazivi[0]
  const reci = nazivi.map(n => n.split(' '))
  let kraj = 0
  while (reci.every(r => r.length > kraj + 1 && r[r.length - 1 - kraj] === reci[0][reci[0].length - 1 - kraj])) kraj++
  const pocetci = reci.map((r, i) => {
    const p = r.slice(0, r.length - kraj).join(' ')
    return i === 0 ? p : p.charAt(0).toLowerCase() + p.slice(1)
  })
  const nabrojano = `${pocetci.slice(0, -1).join(', ')} i ${pocetci[pocetci.length - 1]}`
  return kraj > 0 ? `${nabrojano} ${reci[0].slice(-kraj).join(' ')}` : nabrojano
}

// `novi`: [{ rok, tip }] iz pending_notify.json; `rokovi`: rokovi.json (datumi prijave).
export function porukeONovimRokovima(novi, rokovi) {
  const poTipu = new Map()
  // Izmenjeni rokovi imaju svoju poruku (porukeOIzmenamaRokova).
  for (const r of novi.filter(x => !x.izmena)) {
    const nazivi = poTipu.get(r.tip) ?? []
    // Isti naziv dvaput ne sme da da "Januarski i januarski" (v. check_fon.py).
    if (!nazivi.includes(r.rok)) poTipu.set(r.tip, [...nazivi, r.rok])
  }

  return [...poTipu].map(([tip, nazivi]) => {
    const kind = VRSTA[tip] ?? 'kolokvijuma'
    // Prijava svakog roka, redom po datumu (najranija prva). Ranije je išla samo
    // najranija, pa za februarski 2026/27 niko nije saznao kad je prijava.
    const sPrijavom = nazivi
      .map(rok => ({ rok, datumi: rokovi.find(x => x.rok === rok)?.prijava_datumi ?? [] }))
      .filter(x => x.datumi.length > 0)
      .sort((a, b) => a.datumi[0].split('.').reverse().join('').localeCompare(b.datumi[0].split('.').reverse().join('')))
    // Nazivi istim redom kao prijave, nezavisno od redosleda linkova na FON-u.
    const poRedu = [...sPrijavom.map(x => x.rok), ...nazivi.filter(n => !sPrijavom.some(x => x.rok === n))]
    const delovi = [`${spojiNazive(poRedu)}.`]
    sPrijavom.forEach(({ rok, datumi }, i) => {
      // "Prijava za prvi: ... Za drugi: ..." samo kad ih ima više; reč koja ih
      // razlikuje je prva u nazivu.
      const za = nazivi.length > 1 ? `za ${rok.split(' ')[0].toLowerCase()}` : ''
      if (i === 0) delovi.push(`Prijava${za ? ` ${za}` : ''}: ${opsegPrijave(datumi)}`)
      else delovi.push(`${za.charAt(0).toUpperCase()}${za.slice(1)}: ${opsegPrijave(datumi)}`)
    })
    return {
      title: `Raspored ${kind}`,
      body: delovi.join(' '),
      url: '/rokovi',
      tag: `rok-${nazivi.join('-')}`,
    }
  })
}

// --- Izmenjen rok (check_fon.py: sta_javiti) ----------------------------------
//
// Rok koji je FON ponovo okačio sa drugačijim terminima. `izmenjeni`: stavke iz
// pending_notify.json sa `izmena: { predmeti, prijava }`. Rok sa istim
// terminima ovde ni ne stiže. Tekst se piše za svaku pretplatu posebno
// (porukaOIzmeniRoka), jer svako vidi samo svoje predmete.

const NASLOV_IZMENE = { ispit: 'Izmenjen raspored ispita', kolokvijum: 'Izmenjen raspored kolokvijuma' }
export function porukeOIzmenamaRokova(izmenjeni, rokovi) {
  return izmenjeni.filter(r => r.izmena).map(r => ({
    title: NASLOV_IZMENE[r.tip] ?? NASLOV_IZMENE.kolokvijum,
    url: '/rokovi',
    tag: `rok-izmena-${r.rok}`,
    izmena: {
      rok: r.rok,
      predmeti: r.izmena.predmeti ?? [],
      // Datumi prijave iz novog rokovi.json, samo kad su promenjeni.
      prijava: r.izmena.prijava ? (rokovi.find(x => x.rok === r.rok && x.tip === r.tip)?.prijava_datumi ?? []) : [],
    },
  }))
}

// Tekst za jednu pretplatu, ili null kad se ništa njeno nije promenilo.
// `rokPredmeti` (lib/push.ts) su predmeti koje student vidi na Rokovima:
// čekirani, iz prošlih godina, iz drugog semestra i dodati termini. Pretplata
// bez tog spiska (stara aplikacija, ili student još nije birao predmete) dobija
// poruku uvek: bolje jedna poruka više nego propušten pomeren ispit.
export function porukaOIzmeniRoka(izmena, sub) {
  const prati = Array.isArray(sub?.rokPredmeti) ? new Set(sub.rokPredmeti) : null
  const moji = prati ? izmena.predmeti.filter(p => prati.has(p)) : izmena.predmeti
  const delovi = []
  // Bez spiska se ne zna šta student prati, pa bi prva tri predmeta po
  // abecedi bila nasumična (22. 12: "Analitika lanaca snabdevanja, ... i još
  // 60"). Tada samo broj, osim kad je promenjenih malo.
  // Isti tekst kao kod izmene rasporeda nastave (ciljanje.mjs).
  if (!prati && moji.length > NAJVISE_NAVEDENIH) delovi.push(`Izmenjeni termini za ${moji.length} predmeta, proveri svoje.`)
  else if (moji.length === 1) delovi.push(`Izmenjen termin: ${moji[0]}.`)
  else if (moji.length > 1) delovi.push(`Izmenjeni termini: ${spisak(moji)}.`)
  // Prijava važi za sve koji polažu u tom roku.
  if (izmena.prijava.length > 0) delovi.push(`Nova prijava: ${opsegPrijave(izmena.prijava)}`)
  return delovi.length > 0 ? `${izmena.rok}. ${delovi.join(' ')}` : null
}
