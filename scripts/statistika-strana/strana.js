// Crta brojeve koje vrati /api/podaci (server.mjs). Bez biblioteka: tabele i
// trake su običan HTML, a samo stubići po danu su SVG.
//
// Sav tekst iz podataka ide kroz textContent (append), nikad kao HTML.

const GODINE = ['1', '2', '3', '4']

// --- Sitnice ---------------------------------------------------------------

function el(ime, osobine = {}, ...deca) {
  const e = document.createElement(ime)
  for (const [k, v] of Object.entries(osobine)) {
    if (k === 'stil') for (const [p, x] of Object.entries(v)) e.style.setProperty(p, x)
    else if (v != null && v !== false) e.setAttribute(k, v === true ? '' : v)
  }
  e.append(...deca.flat(Infinity).filter(d => d != null && d !== false))
  return e
}

function svg(ime, osobine = {}, ...deca) {
  const e = document.createElementNS('http://www.w3.org/2000/svg', ime)
  for (const [k, v] of Object.entries(osobine)) e.setAttribute(k, v)
  e.append(...deca)
  return e
}

const broj = n => new Intl.NumberFormat('sr-Latn-RS').format(n)
const udeo = (n, od) => (od ? `${Math.round((100 * n) / od)}%` : '')
const najvise = niz => Math.max(1, ...niz)
const zbir = niz => niz.reduce((z, n) => z + n, 0)

const uDatum = dan => new Date(`${dan}T12:00:00Z`)
const pisi = opcije => {
  const f = new Intl.DateTimeFormat('sr-Latn-RS', { timeZone: 'UTC', ...opcije })
  return dan => f.format(uDatum(dan))
}
const uNedelji = pisi({ weekday: 'short' })
const punDan = pisi({ weekday: 'long' })
// Četvrti padež, za „u subotu“.
const uDan = dan => `u ${['nedelju', 'ponedeljak', 'utorak', 'sredu', 'četvrtak', 'petak', 'subotu'][uDatum(dan).getUTCDay()]} ${datum(dan)}`
const datum = dan => `${Number(dan.slice(8))}. ${Number(dan.slice(5, 7))}.`
const posleDana = (dan, n) => new Date(uDatum(dan).getTime() + n * 864e5).toISOString().slice(0, 10)
const nedeljaOd = dan => posleDana(dan, -((uDatum(dan).getUTCDay() + 6) % 7))

const trajanje = s => (s < 60 ? `${Math.round(s)} s` : `${Math.floor(s / 60)} min ${String(Math.round(s % 60)).padStart(2, '0')} s`)

const celina = (naslov, uz, ...crtez) =>
  el('section', {}, el('div', { class: 'uz' }, el('h2', {}, naslov), uz), el('div', { class: 'crtez' }, ...crtez))
const p = (...t) => el('p', {}, ...t)
const glavno = (veliko, ...t) => el('p', { class: 'glavno' }, el('b', {}, veliko), ...t)
const prazno = t => el('p', { class: 'prazno' }, t)
const legenda = stavke => el('div', { class: 'legenda' }, stavke.map(([ime, boja]) => el('span', { stil: { '--boja': boja } }, ime)))

// Broj sa trakom; duzina je 0 do 1.
const traka = (tekst, duzina, boja) =>
  el('div', { class: 'traka', stil: { '--v': String(duzina), ...(boja && { '--boja': boja }) } }, duzina > 0 ? el('i') : null, el('span', {}, tekst))

// Jačina boje polja; beli tekst tek kad je polje dovoljno tamno.
const polje = (deo, ...deca) =>
  el('div', { class: deo > 0.75 ? 'jako' : null, stil: { '--jacina': (0.1 + 0.9 * deo).toFixed(3) } }, ...deca)

// --- Stubići po danu -------------------------------------------------------

const oblacic = document.getElementById('oblacic')
const uklonioOblacic = () => { oblacic.hidden = true }

function okrugaoKorak(max) {
  const red = 10 ** Math.floor(Math.log10(max / 3))
  return [1, 2, 5, 10].map(x => x * red).find(k => max / k <= 4) || 1
}

// delovi: od dna ka vrhu, [{ boja, vrednost(d), ime }]. napomena(d): red iznad stubića.
function stubici(dani, danas, { delovi, visina, opis, napomena, uOblacicu }) {
  const crtaj = sirina => {
    const levo = 50
    const vrh = 26
    const dno = 46
    const h = visina - vrh - dno
    const ukupno = dani.map(d => zbir(delovi.map(x => x.vrednost(d))))
    const korak = Math.max(1, okrugaoKorak(najvise(ukupno)))
    const max = Math.ceil(najvise(ukupno) / korak) * korak
    const y = v => vrh + h - (h * v) / max
    // Malo dana: stubići ostaju blizu, umesto da se razvuku preko cele strane.
    const mesto = Math.min((sirina - levo) / dani.length, 158)
    const debljina = Math.min(24, Math.max(2, mesto - 2))
    const kraj = levo + mesto * dani.length
    const s = svg('svg', { class: 'stubici', viewBox: `0 0 ${sirina} ${visina}`, height: visina, tabindex: 0, role: 'group', 'aria-label': `${opis}. Strelicama levo i desno po danima.` })
    for (let v = korak; v <= max; v += korak) {
      s.append(svg('line', { class: 'mreza', x1: levo, x2: kraj, y1: y(v), y2: y(v) }), svg('text', { x: levo - 10, y: y(v) + 5, 'text-anchor': 'end' }, broj(v)))
    }
    const pojasevi = []
    // Natpis ispod: svaki dan dok ima mesta, inače samo ponedeljci.
    const sviNatpisi = mesto >= 46
    dani.forEach((d, i) => {
      const x = levo + mesto * i
      const sredina = x + mesto / 2
      const pojas = svg('rect', { class: 'pokazivac', x, y: vrh - 8, width: mesto, height: h + 8 })
      const g = svg('g', d.dan === danas ? { class: 'danas' } : {})
      let donja = 0
      const vidljivi = delovi.filter(q => q.vrednost(d))
      vidljivi.forEach((q, j) => {
        const v = q.vrednost(d)
        const gore = y(donja + v)
        const razmak = j ? 2 : 0
        const vis = Math.max(1, y(donja) - gore - razmak)
        // Zaobljen je samo vrh celog stubića; dno stoji na osi.
        const r = j === vidljivi.length - 1 ? Math.min(4, vis, debljina / 2) : 0
        const a = sredina - debljina / 2
        g.append(svg('path', { fill: q.boja, d: `M${a} ${gore + vis}V${gore + r}Q${a} ${gore} ${a + r} ${gore}H${a + debljina - r}Q${a + debljina} ${gore} ${a + debljina} ${gore + r}V${gore + vis}Z` }))
        donja += v
      })
      s.append(pojas, g)
      if (sviNatpisi) {
        s.append(svg('text', { class: 'vrh', x: sredina, y: y(donja) - 8, 'text-anchor': 'middle' }, napomena(d)))
        s.append(svg('text', { x: sredina, y: visina - 26, 'text-anchor': 'middle' }, d.dan === danas ? 'danas' : uNedelji(d.dan)))
        s.append(svg('text', { x: sredina, y: visina - 7, 'text-anchor': 'middle' }, datum(d.dan)))
      } else if (nedeljaOd(d.dan) === d.dan && x + 40 < sirina) {
        s.append(svg('text', { x: sredina, y: visina - 22, 'text-anchor': 'middle' }, datum(d.dan)))
      }
      pojasevi.push(pojas)
    })
    s.append(svg('line', { class: 'osa', x1: levo, x2: kraj, y1: y(0), y2: y(0) }))

    let izabran = -1
    const pokazi = i => {
      pojasevi[izabran]?.classList.remove('vidi')
      izabran = i
      const d = dani[i]
      if (!d) return uklonioOblacic()
      pojasevi[i].classList.add('vidi')
      oblacic.replaceChildren(
        el('strong', {}, `${punDan(d.dan)} ${datum(d.dan)}${d.dan === danas ? ', dan još traje' : ''}`),
        ...uOblacicu(d).map(([ime, v]) => el('div', {}, el('b', {}, v), ime)))
      oblacic.hidden = false
      const r = pojasevi[i].getBoundingClientRect()
      const desno = r.right + 8 + oblacic.offsetWidth < innerWidth
      oblacic.style.left = `${desno ? r.right + 8 : Math.max(8, r.left - 8 - oblacic.offsetWidth)}px`
      oblacic.style.top = `${Math.max(8, r.top + 8)}px`
    }
    s.addEventListener('pointermove', e => {
      const x = ((e.clientX - s.getBoundingClientRect().left) * sirina) / s.getBoundingClientRect().width
      pokazi(Math.floor((x - levo) / mesto))
    })
    s.addEventListener('pointerleave', () => pokazi(-1))
    s.addEventListener('focus', () => { if (izabran < 0) pokazi(dani.length - 1) })
    s.addEventListener('blur', () => pokazi(-1))
    s.addEventListener('keydown', e => {
      const smer = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
      if (!smer) return
      e.preventDefault()
      pokazi(Math.min(dani.length - 1, Math.max(0, izabran + smer)))
    })
    return s
  }
  // Prava širina se zna tek kad je crtež na strani, a menja se sa prozorom.
  const okvir = el('div')
  let sirina = 0
  posmatraci.push(new ResizeObserver(([u]) => {
    const nova = Math.round(u.contentRect.width)
    if (!nova || nova === sirina) return
    sirina = nova
    okvir.replaceChildren(crtaj(sirina))
  }))
  posmatraci.at(-1).observe(okvir)
  return okvir
}
let posmatraci = []

// --- Celine ----------------------------------------------------------------

const telefona = d => d.novi + d.vratio

function celinaDani(dani, d, sat) {
  const ceo = dani.filter(x => x.dan !== d.danas).at(-1)
  const danas = dani.find(x => x.dan === d.danas)
  const prvi = dani[0]
  return celina('Telefoni po danu',
    [
      ceo && glavno(broj(telefona(ceo)), `telefona ${uDan(ceo.dan)}, poslednjeg celog dana`),
      danas && p(`Danas je do ${sat} ušlo ${broj(telefona(danas))}. Dan još traje, pa je bleđi na crtežu.`),
      prvi.dan !== d.dani[0].dan && p(`Pre ${datum(prvi.dan)} nema upisanih brojeva, pa ti dani nisu nacrtani kao nule.`),
    ],
    legenda([['Vratili se', 'var(--plava)'], ['Novi', 'var(--tirkiz)']]),
    stubici(dani, d.danas, {
      opis: 'Telefoni po danu, vratili se i novi',
      visina: 330,
      delovi: [{ boja: 'var(--plava)', vrednost: x => x.vratio }, { boja: 'var(--tirkiz)', vrednost: x => x.novi }],
      napomena: x => broj(telefona(x)),
      uOblacicu: x => [['ukupno', broj(telefona(x))], ['vratilo se', broj(x.vratio)], ['novih', broj(x.novi)], ['uključilo notifikacije', broj(x.notifikacije)]],
    }),
    el('details', {}, el('summary', {}, 'Tabela po danima'),
      el('table', {},
        el('thead', {}, el('tr', {}, el('th', {}, 'Dan'), ['Vratili se', 'Novi', 'Izabrali predmete', 'od toga prvog dana', 'Uključili notifikacije'].map(t => el('th', { class: 'broj' }, t)))),
        el('tbody', {}, [...dani].reverse().map(x => el('tr', {}, el('th', { scope: 'row' }, `${uNedelji(x.dan)} ${datum(x.dan)}`),
          [x.vratio, x.novi, x.izabrao, x.izabraoPrvogDana, x.notifikacije].map(n => el('td', { class: 'broj' }, broj(n)))))))))
}

function celinaIzbor(dani, d) {
  const novih = zbir(dani.map(x => x.novi))
  const izabralo = zbir(dani.map(x => x.izabraoPrvogDana))
  return celina('Novi telefoni i izbor predmeta',
    [
      novih ? glavno(udeo(izabralo, novih), `novih izabere predmete prvog dana, ${broj(izabralo)} od ${broj(novih)}`) : null,
      p('Nov je pregledač, a ne osoba. Broje se i tvoje probe u privatnom prozoru, a iPhone posle sedam dana bez posete može ponovo da uđe kao nov.'),
    ],
    novih ? legenda([['Izabrali predmete prvog dana', 'var(--tirkiz)'], ['Nisu izabrali', 'var(--osa)']]) : prazno('U ovom periodu nema novih telefona.'),
    novih ? stubici(dani, d.danas, {
      opis: 'Novi telefoni po danu, koliko ih je izabralo predmete prvog dana',
      visina: 250,
      delovi: [{ boja: 'var(--tirkiz)', vrednost: x => x.izabraoPrvogDana }, { boja: 'var(--osa)', vrednost: x => Math.max(0, x.novi - x.izabraoPrvogDana) }],
      napomena: x => udeo(x.izabraoPrvogDana, x.novi),
      uOblacicu: x => [['novih', broj(x.novi)], ['izabralo prvog dana', broj(x.izabraoPrvogDana)], ['izabralo kasnije', broj(x.izabrao - x.izabraoPrvogDana)]],
    }) : null)
}

function celinaKoraci(k) {
  const naslov = 'Gde novi odustanu'
  const koga = p('Broje se samo telefoni koji su prvi put ušli od kad se koraci beleže, svaki najviše jednom po koraku.')
  if (!k) return celina(naslov, koga, prazno('U ovom periodu još nema zabeleženih koraka.'))
  const { koraci, malo } = k
  const pocetak = koraci[0].n
  const i = koraci.findIndex(x => x.korak === k.najgori)
  const saLinka = k.link + k.linkSaPocetne
  const usput = [['Prezime nije dalo grupu', k.bezGrupe], ['Prezime daje više grupa', k.viseGrupa]].filter(([, x]) => x.n)
  // Udeli i najgori korak se pišu tek kad ima dovoljno telefona da nešto znače.
  return celina(naslov,
    [
      malo
        ? glavno(broj(pocetak), `novih je dodirnulo početnu od ${datum(k.od)}`)
        : i > 0 ? glavno(broj(koraci[i].otpalo), `stane između „${koraci[i - 1].naziv}“ i „${koraci[i].naziv}“, najviše od svih koraka`) : null,
      malo ? p(`Još je rano za zaključak. Udeli će se pojaviti kad ih bude oko ${k.dovoljno}.`) : null,
      koga,
      k.nisuDodirnuli ? p(`Početnu nije ni dodirnulo ${broj(k.nisuDodirnuli)} od ${broj(k.novi)} novih. To su botovi i oni koji su samo pogledali.`) : null,
      saLinka ? p(`Tuđ podeljen raspored uzelo je ${broj(saLinka)}. Oni nisu u koracima.`) : null,
    ],
    legenda([['Stigli dovde', 'var(--plava)'], ['Stali pre ovog koraka', 'var(--osa)']]),
    el('table', { class: 'koraci' },
      el('thead', {}, el('tr', {}, el('th', {}, `Od ${datum(k.od)}`), el('th', {}), el('th', { class: 'broj' }, 'Stiglo'), el('th', { class: 'broj' }, 'Stalo pre toga'))),
      el('tbody', {}, koraci.map((x, j) => el('tr', { class: !malo && j === i ? 'najgori' : null },
        el('th', { scope: 'row' }, x.naziv),
        el('td', {}, el('div', { class: 'levak' },
          x.n ? el('i', { stil: { '--v': String(x.n / pocetak), '--boja': 'var(--plava)' } }) : null,
          x.otpalo ? el('i', { stil: { '--v': String(x.otpalo / pocetak), '--boja': 'var(--osa)' } }) : null)),
        el('td', { class: 'broj' }, broj(x.n), malo ? null : el('small', {}, udeo(x.n, pocetak))),
        el('td', { class: 'broj' }, j ? [broj(x.otpalo), malo ? null : el('small', {}, udeo(x.otpalo, koraci[j - 1].n))] : null))))),
    usput.length ? el('table', { class: 'uzo' },
      el('thead', {}, el('tr', {}, el('th', {}, 'Traženje grupe po prezimenu'), el('th', { class: 'broj' }, 'Telefona'), el('th', { class: 'broj' }, 'Ipak stiglo do predmeta'))),
      el('tbody', {}, usput.map(([ime, x]) => el('tr', {}, el('th', { scope: 'row' }, ime), el('td', { class: 'broj' }, broj(x.n)), el('td', { class: 'broj' }, broj(x.prosli)))))) : null)
}

function celinaEkrani({ posete, ekrani, radnje }) {
  if (!ekrani.length && !radnje.length) return celina('Ekrani', null, prazno('U ovom periodu nema podataka o ekranima.'))
  const sekundi = zbir(ekrani.map(e => e.sekunde))
  const prvi = [...ekrani].sort((a, b) => b.sekunde - a.sekunde)[0]
  const prosek = e => (e.otvaranja ? e.sekunde / e.otvaranja : 0)
  const maxProsek = najvise(ekrani.map(prosek))
  const maxRadnji = najvise(radnje.map(r => r.broj))
  return celina('Ekrani',
    [
      sekundi ? glavno(udeo(prvi.sekunde, sekundi), `ukupnog vremena u aplikaciji ode na „${prvi.naziv}“`) : null,
      p('Udeo poseta je koliko je telefona tog dana otvorilo ekran, od svih koji su tog dana ušli. Jedan telefon otvori više ekrana, pa zbir prelazi 100%.'),
    ],
    ekrani.length ? el('table', { class: 'ekrani' },
      el('thead', {}, el('tr', {}, el('th', {}, 'Ekran'), el('th', { class: 't' }, 'Udeo dnevnih poseta'), el('th', { class: 't' }, 'Prosečno vreme po otvaranju'), el('th', { class: 'broj' }, 'Otvaranja'))),
      el('tbody', {}, ekrani.map(e => el('tr', {},
        el('th', { scope: 'row' }, e.naziv),
        el('td', {}, traka(udeo(e.telefona, posete), posete ? Math.min(1, e.telefona / posete) : 0)),
        el('td', {}, traka(trajanje(prosek(e)), prosek(e) / maxProsek, 'var(--tirkiz)')),
        el('td', { class: 'broj' }, broj(e.otvaranja)))))) : null,
    radnje.length ? el('div', { class: 'uzo' }, el('h3', {}, 'Šta su još koristili'),
      el('table', {}, el('tbody', {}, radnje.map(r => el('tr', {}, el('th', { scope: 'row' }, r.naziv), el('td', {}, traka(broj(r.broj), r.broj / maxRadnji))))))) : null)
}

function celinaPovratak(d) {
  const ovaNedelja = nedeljaOd(d.danas)
  const prviDan = d.dani[0].dan
  // Kohorta se u svojoj nedelji ne vraća, pa kolone kreću od prve u kojoj neko može.
  const redovi = d.povratak.filter(k => k.kohorta === 'pre' || k.velicina || k.istekla)
  const nedelje = [...new Set(redovi.flatMap(k => Object.keys(k.nedelje)))].sort()
  const mladi = redovi.filter(k => k.kohorta === ovaNedelja)
  const uz = [
    p('Red su telefoni koji su prvi put ušli iste nedelje, a kolona nedelja u kojoj su se bar jednom vratili.'),
    mladi.length ? p(`Povratak novih od ${datum(ovaNedelja)} vidi se od ${datum(posleDana(ovaNedelja, 7))}`) : null,
  ]
  if (!nedelje.length) return celina('Povratak', uz, prazno('Još niko nije mogao da se vrati u narednoj nedelji.'))
  const natpis = n => [datum(n < prviDan ? prviDan : n), n === ovaNedelja ? el('small', {}, el('br'), 'u toku') : n < prviDan ? el('small', {}, el('br'), 'deo nedelje') : null]
  return celina('Povratak', uz, el('div', { class: 'listaj' }, el('table', { class: 'povratak' },
    el('thead', {}, el('tr', {}, el('th', {}, 'Prvi ulazak', el('small', {}, el('br'), 'i povratak u nedelji od')), nedelje.map(n => el('th', {}, natpis(n))))),
    el('tbody', {}, redovi.map(k => el('tr', {},
      el('th', { scope: 'row' }, k.kohorta === 'pre' ? 'pre brojanja' : `nedelja od ${datum(k.kohorta)}`,
        el('small', {}, k.kohorta === 'pre' ? 'ne zna se koliko ih je bilo' : k.istekla ? 'broj novih više nije sačuvan' : `${broj(k.velicina)} novih`)),
      nedelje.map(n => {
        const v = k.nedelje[n]
        if (k.kohorta !== 'pre' && n <= k.kohorta) return el('td')
        if (!v) return el('td', {}, polje(0, '0'))
        return k.velicina
          ? el('td', {}, polje(Math.min(1, v / k.velicina), udeo(v, k.velicina), el('small', {}, broj(v))))
          : el('td', {}, el('div', { class: 'bezudela' }, broj(v)))
      })))))))
}

function celinaGodine(d) {
  const boje = g => ({ '--boja': `var(--g${g})`, '--na': `var(--na-g${g})` })
  const red = (naslov, ispod, godine) => {
    const ukupno = zbir(Object.values(godine))
    return [
      el('div', {}, naslov, el('small', {}, ispod(ukupno))),
      el('div', { class: 'podela', role: 'img', 'aria-label': GODINE.map(g => `${g}. godina ${broj(godine[g])}, ${udeo(godine[g], ukupno)}`).join('; ') },
        GODINE.filter(g => godine[g]).map(g => el('span', { title: `${g}. godina: ${broj(godine[g])}`, stil: { '--n': String(godine[g]), ...boje(g) } },
          godine[g] / ukupno >= 0.07 ? udeo(godine[g], ukupno) : ''))),
    ]
  }
  const ovaNedelja = nedeljaOd(d.danas)
  const saNotifikacijama = Object.fromEntries(d.pretplate.poGodini.map(x => [x.godina, x.n]))
  const nedelje = d.godine.slice(-6).reverse()
  const kolone = [...nedelje.map(n => [n.nedelja === ovaNedelja ? 'Ova nedelja' : `Od ${datum(n.nedelja)}`, n.godine]), ['Notifikacije', saNotifikacijama]]
  const imaNotifikacija = zbir(Object.values(saNotifikacijama)) > 0
  if (!nedelje.length && !imaNotifikacija) return celina('Godina studija', null, prazno('Još nema telefona sa poznatom godinom.'))
  return celina('Godina studija',
    [
      p('Svaki telefon javi godinu jednom nedeljno. Zato se nedelje čitaju svaka za sebe: isti telefon je u svakoj od njih.'),
      d.pretplate.bezGodine ? p(`Kod notifikacija se za ${broj(d.pretplate.bezGodine)} uređaja ne zna godina, jer su ih uključili pre nego što se pamtila.`) : null,
    ],
    legenda(GODINE.map(g => [`${g}. godina`, `var(--g${g})`])),
    el('div', { class: 'godine' },
      nedelje.map(n => red(n.nedelja === ovaNedelja ? 'Ova nedelja, u toku' : `Nedelja od ${datum(n.nedelja)}`, u => `${broj(u)} telefona`, n.godine)),
      imaNotifikacija ? red('Uključene notifikacije', u => `${broj(u)} sa poznatom godinom`, saNotifikacijama) : null),
    el('details', {}, el('summary', {}, 'Tabela po godinama'),
      el('table', { class: 'uzo' },
        el('thead', {}, el('tr', {}, el('th', {}, 'Godina'), kolone.map(([t]) => el('th', { class: 'broj' }, t)))),
        el('tbody', {}, GODINE.map(g => el('tr', {}, el('th', { scope: 'row' }, `${g}. godina`), kolone.map(([, x]) => el('td', { class: 'broj' }, broj(x[g])))))))))
}

function celinaUredjaji(d) {
  const naslov = 'Koliko telefona ima notifikacije'
  const koga = p('Broji se svaki uređaj sa izabranom godinom, jednom nedeljno. iPhone u browseru ne može da ih primi, a isti iPhone sa početnog ekrana se broji kao drugi uređaj.')
  const nedelje = d.uredjaji.slice(-6).reverse()
  if (!nedelje.length) return celina(naslov, koga, prazno('U ovom periodu još nijedan uređaj nije javio da li ih ima.'))
  const sad = nedelje[0]
  const uToku = sad.nedelja === nedeljaOd(d.danas)
  const kad = n => (n.nedelja === nedeljaOd(d.danas) ? 'ova nedelja, u toku' : `nedelja od ${datum(n.nedelja)}`)
  return celina(naslov,
    [
      glavno(udeo(sad.notif, sad.ukupno), `ima uključene notifikacije, ${broj(sad.notif)} od ${broj(sad.ukupno)} uređaja ${uToku ? 'ove nedelje' : `u nedelji od ${datum(sad.nedelja)}`}`),
      p(`Instaliranu aplikaciju koristi ${broj(sad.instalirana)}, to jest ${udeo(sad.instalirana, sad.ukupno)}.`),
      koga,
    ],
    el('table', { class: 'uredjaji' },
      el('thead', {}, el('tr', {}, el('th', {}, `Uređaj, ${kad(sad)}`), el('th', {}, 'Udeo sa notifikacijama'), el('th', { class: 'broj' }, 'Uključene'), el('th', { class: 'broj' }, 'Svi'))),
      el('tbody', {}, sad.uredjaji.map(u => el('tr', {},
        el('th', { scope: 'row' }, u.naziv),
        el('td', {}, traka(udeo(u.notif, u.n), u.n ? u.notif / u.n : 0)),
        el('td', { class: 'broj' }, broj(u.notif)),
        el('td', { class: 'broj' }, broj(u.n)))))),
    nedelje.length > 1 ? el('details', {}, el('summary', {}, 'Po nedeljama'),
      el('table', { class: 'uredjaji' },
        el('thead', {}, el('tr', {}, el('th', {}, 'Nedelja'), el('th', {}, 'Udeo sa notifikacijama'), el('th', { class: 'broj' }, 'Uključene'), el('th', { class: 'broj' }, 'Svi'))),
        el('tbody', {}, nedelje.map(n => el('tr', {},
          el('th', { scope: 'row' }, kad(n)),
          el('td', {}, traka(udeo(n.notif, n.ukupno), n.ukupno ? n.notif / n.ukupno : 0)),
          el('td', { class: 'broj' }, broj(n.notif)),
          el('td', { class: 'broj' }, broj(n.ukupno))))))) : null)
}

function celinaGrupe({ ukupno, poGodini, saDodatim }) {
  const max = najvise(poGodini.flatMap(g => g.grupe.map(x => x.n)))
  const redovi = poGodini.flatMap(g => ['ISiT', 'MiO', null].map(smer => ({ g, smer, grupe: g.grupe.filter(x => x.smer === smer) })))
    .filter(r => r.grupe.length)
  return celina('Notifikacije po grupama',
    [
      glavno(broj(ukupno), 'uređaja sada ima uključene notifikacije'),
      p('Ovo je trenutno stanje i ne zavisi od izabranog perioda.'),
      saDodatim ? p(`Termine iz drugih grupa ili godina dodalo je ${broj(saDodatim)}.`) : null,
    ],
    ukupno ? el('div', {}, redovi.map((r, i) => el('div', { class: `smer${i && redovi[i - 1].g !== r.g ? ' nova' : ''}` },
      el('div', {}, `${r.g.godina}. godina, ${r.smer ?? 'bez smera'} `, el('small', {}, broj(zbir(r.grupe.map(x => x.n))))),
      el('div', { class: 'grupe' }, r.grupe.map(x => {
        const e = polje(x.n / max, el('small', {}, x.ime), broj(x.n))
        if (!x.n) e.className = 'nula'
        return e
      }))))) : prazno('Još niko nema uključene notifikacije.'))
}

function celinaPredmeti({ predmeti, saPredmetima }) {
  if (!predmeti.length) return null
  const redovi = lista => el('table', { class: 'predmeti' }, el('tbody', {}, lista.map(([ime, n]) =>
    el('tr', {}, el('th', { scope: 'row' }, ime), el('td', {}, traka(udeo(n, saPredmetima), n / saPredmetima)), el('td', { class: 'broj' }, broj(n))))))
  return celina('Najčešće izabrani predmeti',
    p(`Udeo od ${broj(saPredmetima)} uređaja koji imaju notifikacije i izabrane predmete.`),
    redovi(predmeti.slice(0, 15)),
    predmeti.length > 15 ? el('details', {}, el('summary', {}, `Još ${predmeti.length - 15}`), redovi(predmeti.slice(15))) : null)
}

// --- Učitavanje ------------------------------------------------------------

const sadrzaj = document.getElementById('sadrzaj')
const procitano = document.getElementById('procitano')
const greska = document.getElementById('greska')
let zahtev = 0

function nacrtaj(d) {
  const sad = new Date()
  const sat = new Intl.DateTimeFormat('sr-Latn-RS', { hour: '2-digit', minute: '2-digit' }).format(sad)
  posmatraci.forEach(x => x.disconnect())
  posmatraci = []
  uklonioOblacic()
  const od = d.dani.findIndex(x => !x.prazan)
  const dani = od < 0 ? [] : d.dani.slice(od)
  sadrzaj.replaceChildren(...[
    ...(dani.length ? [celinaDani(dani, d, sat), celinaIzbor(dani, d)] : [celina('Telefoni po danu', null, prazno('U ovom periodu nema nijednog upisa.'))]),
    celinaKoraci(d.koraci),
    celinaEkrani(d.ekrani),
    celinaPovratak(d),
    celinaGodine(d),
    celinaUredjaji(d),
    celinaGrupe(d.pretplate),
    celinaPredmeti(d.pretplate),
  ].filter(Boolean))
  // Najnovije nedelje su desno, a kad ih je mnogo, tabela se pomera.
  document.querySelector('.listaj')?.scrollTo({ left: 1e5 })
  procitano.textContent = `${punDan(d.danas)} ${datum(d.danas)}, pročitano u ${sat}`
}

async function ucitaj() {
  const ovaj = ++zahtev
  const dana = document.querySelector('input[name="dana"]:checked').value
  sadrzaj.setAttribute('aria-busy', 'true')
  procitano.textContent = 'Čitam brojeve iz baze'
  let poruka = null
  try {
    const res = await fetch(`/api/podaci?dana=${dana}`)
    const d = await res.json()
    // Stigao je odgovor za period koji više nije izabran.
    if (ovaj !== zahtev) return
    if (res.ok) nacrtaj(d)
    else poruka = d.greska
  } catch (e) {
    if (ovaj !== zahtev) return
    console.error(e)
    poruka = 'Server ne odgovara. Proveri da li je komanda u terminalu još pokrenuta.'
  }
  greska.hidden = !poruka
  greska.textContent = poruka ?? ''
  if (poruka) procitano.textContent = sadrzaj.childElementCount ? 'Prikazani su raniji brojevi' : 'Brojevi nisu pročitani'
  sadrzaj.setAttribute('aria-busy', 'false')
}

const KLJUC_TEME = 'statistika_tema'
const dugmeTeme = document.getElementById('tema')
function postaviTemu(tema) {
  document.documentElement.dataset.tema = tema
  dugmeTeme.textContent = tema === 'tamna' ? 'Svetla tema' : 'Tamna tema'
}
postaviTemu(localStorage.getItem(KLJUC_TEME) ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'tamna' : 'svetla'))
dugmeTeme.addEventListener('click', () => {
  const tema = document.documentElement.dataset.tema === 'tamna' ? 'svetla' : 'tamna'
  localStorage.setItem(KLJUC_TEME, tema)
  postaviTemu(tema)
})
document.getElementById('osvezi').addEventListener('click', ucitaj)
document.getElementById('period').addEventListener('change', ucitaj)
ucitaj()
