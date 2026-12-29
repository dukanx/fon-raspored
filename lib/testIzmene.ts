// Izmena u jednoj rečenici, samo za testove: tako se u očekivanom rezultatu
// odmah vidi šta je bilo i šta je sada. Prikaz u aplikaciji je u lib/redoviIzmena.

import type { Promena, TerminNastave } from './izmene'
import type { PromenaRoka, TerminRoka } from './izmeneRokova'
import { DAY_SHORT } from './schedule'
import { formatDateSr, getDaySr } from './date'

function recenica(naziv: string, bilo: string[], sada: string[], gde: string): string {
  if (!sada.length) return `${naziv}: više nije u ${gde} (${bilo.join('; ')})`
  if (!bilo.length) return `${naziv}: nov termin ${sada.join('; ')}`
  return `${naziv}: ${bilo.join('; ')} → ${sada.join('; ')}`
}

// "Matematika 1 (P): Pon 08:15, Amfiteatar 3 → Pon 08:15, Amfiteatar 1"
export function opisPromene(p: Promena): string {
  const opis = (t: TerminNastave) => `${DAY_SHORT[t.dan]} ${t.start}, ${t.sale.join(', ')}`
  return recenica(`${p.predmet} (${p.tip})`, p.bilo.map(opis), p.sada.map(opis), 'rasporedu')
}

// "Programiranje 1 (NA), pismeni: sre, 20. jan 14:00-15:15 → čet, 14. jan 09:15-10:30"
export function opisPromeneRoka(p: PromenaRoka): string {
  const vrsta = p.tip === 'kolokvijum' ? 'kolokvijum' : { P: 'pismeni', U: 'usmeni' }[p.vrsta]
  const opis = (t: TerminRoka) => {
    const vreme = t.end ? `${t.start}-${t.end}` : t.start
    const mesto = t.sale.length === 0 ? '' : t.sale.length <= 3 ? `, ${t.sale.join(', ')}` : `, ${t.sale.length} sala`
    return `${getDaySr(t.datum)}, ${formatDateSr(t.datum)} ${vreme}${mesto}${t.note ? ` (${t.note})` : ''}`
  }
  return recenica(vrsta ? `${p.predmet}, ${vrsta}` : p.predmet, p.bilo.map(opis), p.sada.map(opis), 'roku')
}
