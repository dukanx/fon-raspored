// Događaji koje je student sam dodao u Rokove (dogovoren usmeni, konsultacije…).
//
// Do decembra 2026. čuvali su se po grupi, pa su posle promene grupe nestajali
// sa Rokova iako su i dalje bili na telefonu. Sada su vezani za telefon, a
// `mojiDogadjaji` pri čitanju pokupi i sve što je ostalo pod starim grupama.
import type { CustomRokEntry } from './types'
import { app, dogadjajiPoGrupama } from './storage'

// Isti događaj unet u dve grupe (npr. ponovo dodat pošto je nestao) ima
// različit id, pa se poredi sadržaj.
const sadrzaj = (e: CustomRokEntry) =>
  JSON.stringify([e.subject, e.type ?? '', e.date, e.start, e.end, [...(e.rooms ?? [])].sort(), e.note ?? ''])

// Dodaje `novi` na `postojeci` bez duplikata. Dva različita događaja sa istim
// id-jem ostaju oba (drugi dobija svoj id), da se ništa ne izgubi.
export function spojiDogadjaje(postojeci: CustomRokEntry[], novi: CustomRokEntry[]): CustomRokEntry[] {
  const vecIma = new Set(postojeci.map(sadrzaj))
  const spojeni = [...postojeci]
  for (const e of novi) {
    if (vecIma.has(sadrzaj(e))) continue
    let id = e.id
    for (let n = 2; spojeni.some(x => x.id === id); n++) id = `${e.id}-${n}`
    spojeni.push(id === e.id ? e : { ...e, id })
  }
  return spojeni
}

export function mojiDogadjaji(): CustomRokEntry[] {
  const sacuvani = app.dogadjaji.get()
  const stari = dogadjajiPoGrupama()
    .map(kljuc => ({ kljuc, dogadjaji: kljuc.get() }))
    .filter(s => Array.isArray(s.dogadjaji))
  if (!stari.length) return sacuvani

  const svi = stari.reduce((acc, s) => spojiDogadjaje(acc, s.dogadjaji), sacuvani)
  // Prvo upis, pa tek onda brisanje starih: ako upis ne uspe (pun ili zabranjen
  // storage), stari ostaju i spajanje se ponovi sledeći put.
  try {
    app.dogadjaji.set(svi)
    for (const s of stari) s.kljuc.remove()
  } catch {
    // događaji se svejedno prikažu
  }
  return svi
}
