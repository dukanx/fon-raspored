// lib/sale.ts
//
// Spisak sala jednog ispita, za prikaz. Pismeni ispit ume da ima i 19 sala, pa
// se uzastopne pišu kao opseg: "Sale 13-18, amfiteatri 1-5, čitaonica". Nijedna
// sala se ne izostavlja. Bez React-a, da može da se testira.

// "4", "4 i 5", "4, 5 i 6"
export const spoji = (niz: string[]) =>
  niz.length < 2 ? niz.join('') : `${niz.slice(0, -1).join(', ')} i ${niz[niz.length - 1]}`

// ["12", "13", "14", "20", "21"] -> ["12-14", "20", "21"]. Opseg tek od tri
// uzastopne (dve su kraće zarezom), i samo kad su iste dužine: "09" i "10" su
// susedne, a "9" i "012" su različito obeležene sale.
function opsezi(brojevi: string[]): string[] {
  const nizovi: string[][] = []
  for (const b of [...brojevi].sort((x, y) => +x - +y || x.localeCompare(y))) {
    const niz = nizovi[nizovi.length - 1]
    const pre = niz?.[niz.length - 1]
    if (pre && pre.length === b.length && +b === +pre + 1) niz.push(b)
    else nizovi.push([b])
  }
  return nizovi.flatMap(n => (n.length > 2 ? [`${n[0]}-${n[n.length - 1]}`] : n))
}

export function spisakSala(rooms: string[]): string {
  const sale = [...new Set(rooms)]
  const brojevi = sale.filter(s => /^\d+$/.test(s))
  const amfiteatri = sale.flatMap(s => s.match(/^Amfiteatar (\d+)$/)?.[1] ?? [])
  // Čitaonica, i ono što je student sam upisao uz svoj događaj.
  const ostalo = sale.filter(s => !/^(Amfiteatar )?\d+$/.test(s))
  // Vrste se odvajaju zarezom, a "i" je samo unutar vrste ("sale 13, 15 i 18,
  // amfiteatri 1 i 3, čitaonica"), da ne bude dva "i" zaredom.
  const tekst = [
    ...(brojevi.length ? [`${brojevi.length > 1 ? 'sale' : 'sala'} ${spoji(opsezi(brojevi))}`] : []),
    ...(amfiteatri.length ? [`${amfiteatri.length > 1 ? 'amfiteatri' : 'amfiteatar'} ${spoji(opsezi(amfiteatri))}`] : []),
    ...ostalo.map(s => (s === 'Čitaonica' ? 'čitaonica' : s)),
  ].join(', ')
  // Broj posle "i" ne prelazi sam u novi red.
  return (tekst.charAt(0).toUpperCase() + tekst.slice(1)).replace(/ i (?=\d)/g, ' i\u00a0')
}
