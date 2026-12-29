// lib/ponudaNotifikacija.ts
//
// Kad aplikacija sama ponudi notifikacije, i šta tada nudi. Prozor je naš, a
// sistemsko pitanje browsera ide tek na dodir dugmeta: ko tamo odbije, ne može
// ponovo da se pita, a naš prozor sme da se ponovi.
//
//   'ukljuci'    aplikacija je instalirana: pita za notifikacije
//   'instaliraj' telefon u browseru: korak za početni ekran, a pitanje sledi
//                kad se aplikacija otvori odatle. Na iPhone-u je to jedini put,
//                a na Androidu bi notifikacije radile i ovde, ali instalirana
//                aplikacija ih zadrži i lakše se otvara.
//
// Na računaru u browseru se ne nudi ništa; zvonce na Rokovima i red u Izmeni su
// tu za svakoga ko ih traži.
//
// Nov student je vidi kao poslednji slajd tura posle izbora predmeta
// (app/(tabs)/raspored), ne kao dodatni prozor, i tog dana ništa više. Zaseban
// prozor (NotificationIntro) dobije instalirana aplikacija kad je tur već prošao,
// a telefon u browseru samo dok je traka za instalaciju zatvorena, jer ona nudi
// isto. Ko odloži, vidi ga ponovo na Rokovima, gde notifikacije imaju najviše smisla.

import { app, byGroup } from './storage'
import { danasBg } from './date'
import { banerSkriven } from './install'
import { getPushSubscription, notificationPermission, pushSupported } from './push'
import { isAndroid, isIOS, isStandalone } from './uredjaj'

export type Ponuda = 'ukljuci' | 'instaliraj'
// 'tur' je slajd u prvom turu, ostalo je zaseban prozor na tom ekranu.
export type EkranPonude = 'tur' | 'raspored' | 'rokovi'

export type StanjePonude = {
  // Koliko puta je ponuda prikazana i kog dana poslednji put (YYYY-MM-DD). null uz
  // puta > 0: stari zapis, odložio je nekad pre nego što se dan pamtio.
  puta: number
  kad: string | null
  // Prikazana u instaliranoj aplikaciji; `puta` od tada broji samo nju. Android
  // deli podatke između browsera i aplikacije, pa bi se inače sabiralo oboje.
  uAplikaciji?: boolean
  // Student je notifikacije sam isključio: više se ne nude.
  iskljucio?: boolean
}

// Koliko dana posle prve, druge i treće ponude ide sledeća. Posle četvrte više
// ne pitamo; zvonce na Rokovima i red u Izmeni ostaju.
export const RAZMACI_DANA = [3, 7, 14]

const danaIzmedju = (od: string, do_: string) => Math.round((Date.parse(do_) - Date.parse(od)) / 86_400_000)

// Da li je danas vreme za ponudu, bez obzira na to da li uređaj može da je prihvati.
export function vremeJe(s: StanjePonude, danas: string, ekran: EkranPonude, instalirana: boolean): boolean {
  if (s.iskljucio) return false
  if (s.puta === 0 || !s.kad) return true
  // Tek je instalirao aplikaciju: prvo otvaranje je najbolji trenutak.
  if (instalirana && !s.uAplikaciji) return true
  if (s.puta > RAZMACI_DANA.length || ekran !== 'rokovi') return false
  return danaIzmedju(s.kad, danas) >= RAZMACI_DANA[s.puta - 1]
}

export function vrstaPonude(u: { telefon: boolean; instalirana: boolean; podrzava: boolean; dozvola: NotificationPermission }): Ponuda | null {
  if (u.dozvola === 'denied') return null
  if (u.instalirana) return u.podrzava ? 'ukljuci' : null
  return u.telefon ? 'instaliraj' : null
}

// --- Browser ---------------------------------------------------------------

// Ko je pre ovoga u instaliranoj aplikaciji već video prozor, video ga je jednom,
// ne zna se kad.
function stanje(): StanjePonude {
  const s = app.ponudaNotif.get()
  return s.puta === 0 && app.notifIntroSeen.get() ? { ...s, puta: 1, uAplikaciji: true } : s
}

const vrstaOvde = () =>
  vrstaPonude({ telefon: isIOS() || isAndroid(), instalirana: isStandalone(), podrzava: pushSupported(), dozvola: notificationPermission() })

// Šta sad ponuditi na ovom ekranu, ili null.
export async function ponudaSad(ekran: EkranPonude): Promise<Ponuda | null> {
  if (!vremeJe(stanje(), danasBg(), ekran, isStandalone())) return null
  const vrsta = vrstaOvde()
  // Van tura isto nudi traka na vrhu (InstallBanner), pa prozor ide samo dok je
  // ona zatvorena.
  if (vrsta === 'instaliraj' && ekran !== 'tur' && !banerSkriven()) return null
  // Bez dozvole pretplate sigurno nema, pa se service worker ne dira bez potrebe.
  if (vrsta && notificationPermission() === 'granted' && (await getPushSubscription())) return null
  return vrsta
}

// Traka za instalaciju ne ide dok tur tek predstoji, ni istog dana kad je korak za
// početni ekran već prikazan (ili preskočen).
export function trakaSme(grupa: string): boolean {
  return !turCeka(grupa) && stanje().kad !== danasBg()
}

// Zove se kad se ponuda zaista vidi, a ne na "kasnije", da se računa i kad
// student samo zatvori aplikaciju.
export function zapamtiPonudu(): void {
  const s = stanje()
  const prviPutUAplikaciji = isStandalone() && !s.uAplikaciji
  app.ponudaNotif.set({
    ...s,
    puta: prviPutUAplikaciji ? 1 : s.puta + 1,
    kad: danasBg(),
    ...(prviPutUAplikaciji && { uAplikaciji: true }),
  })
}

// Tur zatvoren pre slajda sa ponudom: računa se kao da ju je odložio, da mu istog
// dana ne iskoči kao prozor.
export function preskocioPonudu(): void {
  if (stanje().kad !== danasBg()) zapamtiPonudu()
}

// Da li Raspored tek treba da prikaže tur ili neki njegov slajd. Ponuda je tada
// deo tura, pa zaseban prozor čeka, da ne iskoče dva jedan za drugim.
export function turCeka(grupa: string): boolean {
  return !app.appTourSeen.get() || !app.mojiTerminiIntroSeen.get() ||
    (byGroup.prevSubjects(grupa).get().length > 0 && !app.prevSubjectsIntroSeen.get())
}
