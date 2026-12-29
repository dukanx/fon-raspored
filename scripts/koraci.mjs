// Gde novi telefoni odustanu između početne i izabranih predmeta. Koristi ga
// scripts/statistika.mjs; koraci i šta koji znači su u lib/koraci.ts.

export const NAZIV_KORAKA = {
  dodir: 'Dodirnuli početnu',
  godina: 'Izabrali godinu',
  podaci: 'Počeli da unose podatke',
  predmeti: 'Stigli do spiska predmeta',
  gotovo: 'Potvrdili predmete',
}

// Ispod ovoliko telefona udeli previše skaču da bi se iz njih zaključivalo
// (kod 100 je procena plus-minus oko 10 procentnih poena).
const MALO = 100

// Zbir koraka za period. Dan je dan kad se korak desio, pa ko dodirne početnu
// danas, a predmete izabere sutra, ulazi u dva dana, ali jednom u svaki korak.
// poDanu: { 'YYYY-MM-DD': { 'korak:dodir': '3', ... } | null }.
export function zbirKoraka(poDanu) {
  const od = Object.keys(poDanu).sort().find(d => Object.keys(poDanu[d] ?? {}).some(p => p.startsWith('korak:')))
  if (!od) return null
  const z = polje => Object.entries(poDanu).reduce((n, [dan, h]) => (dan < od ? n : n + Number(h?.[polje] ?? 0)), 0)
  const linkSaPocetne = z('korak:link-sa-pocetne')
  let pre = null
  const koraci = Object.entries(NAZIV_KORAKA).map(([k, naziv]) => {
    // Ko je sa početne otišao na tuđ raspored nije odustao, pa se ne računa.
    const n = Math.max(0, z(`korak:${k}`) - (k === 'dodir' ? linkSaPocetne : 0))
    const otpalo = pre == null ? 0 : Math.max(0, pre - n)
    pre = n
    return { korak: k, naziv, n, otpalo }
  })
  return {
    od,
    novi: z('novi'),
    koraci,
    link: z('korak:link'),
    linkSaPocetne,
    bezGrupe: { n: z('korak:bez-grupe'), prosli: z('korak:bez-grupe-prosao') },
    viseGrupa: { n: z('korak:vise-grupa'), prosli: z('korak:vise-grupa-prosao') },
  }
}

const udeo = (n, od) => (od ? `${Math.round((100 * n) / od)}%` : '-')

export function izvestajKoraka(poDanu) {
  const z = zbirKoraka(poDanu)
  if (!z) return ''
  const { koraci, link, linkSaPocetne, bezGrupe, viseGrupa } = z
  const pocetak = koraci[0].n
  const redovi = ['', `Dokle stignu novi telefoni (od ${z.od}, udeo od onih koji su dodirnuli početnu):`]
  koraci.forEach((k, i) => {
    const otpalo = i ? `   ${String(k.otpalo).padStart(4)} stalo pre toga (${udeo(k.otpalo, koraci[i - 1].n)})` : ''
    redovi.push(`  ${k.naziv.padEnd(26)} ${String(k.n).padStart(5)}  ${udeo(k.n, pocetak).padStart(4)}${otpalo}`)
  })
  const najgore = koraci.slice(1).reduce((a, b) => (b.otpalo > a.otpalo ? b : a))
  if (najgore.otpalo) {
    const pre = koraci[koraci.indexOf(najgore) - 1]
    redovi.push(`  Najviše ih stane između „${pre.naziv}“ i „${najgore.naziv}“.`)
  }
  if (bezGrupe.n) redovi.push(`  Prezime nije dalo grupu: ${bezGrupe.n}, a do predmeta je ipak stiglo ${bezGrupe.prosli}.`)
  if (viseGrupa.n) redovi.push(`  Prezime daje više grupa: ${viseGrupa.n}, a do predmeta je stiglo ${viseGrupa.prosli}.`)
  if (link + linkSaPocetne) redovi.push(`  Uzeli tuđ podeljen raspored: ${link + linkSaPocetne} (nisu u koracima gore).`)
  const ostali = z.novi - pocetak - link - linkSaPocetne
  if (ostali > 0) redovi.push(`  Novi koji početnu nisu ni dodirnuli: ${ostali} od ${z.novi} (botovi i ko je samo pogledao).`)
  if (pocetak < MALO) redovi.push(`  Malo podataka: udeli nešto znače tek od oko ${MALO} telefona u prvom redu.`)
  return redovi.join('\n')
}
