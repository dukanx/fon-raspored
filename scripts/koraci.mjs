// Gde novi telefoni odustanu između početne i izabranih predmeta. Koriste ga
// scripts/statistika.mjs i strana (scripts/statistika-strana/); koraci i šta koji znači su u lib/koraci.ts.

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
// Ko je krenuo pre perioda, a nastavio u njemu, u podacima ima samo kasnije
// korake. Pošto je prošao i ranije, raniji korak ne može da bude manji od
// kasnijeg, pa udeo ne prelazi 100%.
// poDanu: { 'YYYY-MM-DD': { 'korak:dodir': '3', ... } | null }.
export function zbirKoraka(poDanu) {
  const od = Object.keys(poDanu).sort().find(d => Object.keys(poDanu[d] ?? {}).some(p => p.startsWith('korak:')))
  if (!od) return null
  const z = polje => Object.entries(poDanu).reduce((n, [dan, h]) => (dan < od ? n : n + Number(h?.[polje] ?? 0)), 0)
  const linkSaPocetne = z('korak:link-sa-pocetne')
  // Ko je sa početne otišao na tuđ raspored nije odustao, pa se ne računa.
  const stiglo = Object.keys(NAZIV_KORAKA).map(k => Math.max(0, z(`korak:${k}`) - (k === 'dodir' ? linkSaPocetne : 0)))
  let pre = null
  const koraci = Object.entries(NAZIV_KORAKA).map(([k, naziv], i) => {
    const n = Math.max(...stiglo.slice(i))
    const otpalo = pre == null ? 0 : Math.max(0, pre - n)
    pre = n
    return { korak: k, naziv, n, otpalo }
  })
  const najgori = koraci.slice(1).reduce((a, b) => (b.otpalo > a.otpalo ? b : a))
  const novi = z('novi')
  const link = z('korak:link')
  return {
    od,
    novi,
    koraci,
    // Korak pre kog ih najviše stane; null dok niko nije stao.
    najgori: najgori.otpalo ? najgori.korak : null,
    malo: koraci[0].n < MALO,
    dovoljno: MALO,
    nisuDodirnuli: Math.max(0, novi - koraci[0].n - link - linkSaPocetne),
    link,
    linkSaPocetne,
    bezGrupe: { n: z('korak:bez-grupe'), prosli: z('korak:bez-grupe-prosao') },
    viseGrupa: { n: z('korak:vise-grupa'), prosli: z('korak:vise-grupa-prosao') },
  }
}

const udeo = (n, od) => (od ? `${Math.round((100 * n) / od)}%` : '-')

export function izvestajKoraka(poDanu) {
  const z = zbirKoraka(poDanu)
  if (!z) return ''
  const { koraci, najgori, link, linkSaPocetne, bezGrupe, viseGrupa } = z
  const pocetak = koraci[0].n
  const redovi = ['', `Dokle stignu novi telefoni (od ${z.od}, udeo od onih koji su dodirnuli početnu):`]
  koraci.forEach((k, i) => {
    const otpalo = i ? `   ${String(k.otpalo).padStart(4)} stalo pre toga (${udeo(k.otpalo, koraci[i - 1].n)})` : ''
    redovi.push(`  ${k.naziv.padEnd(26)} ${String(k.n).padStart(5)}  ${udeo(k.n, pocetak).padStart(4)}${otpalo}`)
  })
  if (najgori) {
    const i = koraci.findIndex(k => k.korak === najgori)
    redovi.push(`  Najviše ih stane između „${koraci[i - 1].naziv}“ i „${koraci[i].naziv}“.`)
  }
  if (bezGrupe.n) redovi.push(`  Prezime nije dalo grupu: ${bezGrupe.n}, a do predmeta je ipak stiglo ${bezGrupe.prosli}.`)
  if (viseGrupa.n) redovi.push(`  Prezime daje više grupa: ${viseGrupa.n}, a do predmeta je stiglo ${viseGrupa.prosli}.`)
  if (link + linkSaPocetne) redovi.push(`  Uzeli tuđ podeljen raspored: ${link + linkSaPocetne} (nisu u koracima gore).`)
  if (z.nisuDodirnuli) redovi.push(`  Novi koji početnu nisu ni dodirnuli: ${z.nisuDodirnuli} od ${z.novi} (botovi i ko je samo pogledao).`)
  if (z.malo) redovi.push(`  Malo podataka: udeli nešto znače tek od oko ${MALO} telefona u prvom redu.`)
  return redovi.join('\n')
}
