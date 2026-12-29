// Jedan izvor istine za sve `fon_*` ključeve u local/sessionStorage.
//
// Zašto: ključevi su ranije bili razbacani kao template-literali po više fajlova
// (raspored, rokovi, izborni, semester, providers…), pa su lako nastajale
// nesinhronizacije (npr. reset na promenu semestra koji promaši neki ključ).
// Ovde su definisani jednom, sa tipovima i SSR-safe pristupom.
//
// Konvencija:
//   - session.*  -> sessionStorage (traje koliko i tab)
//   - saved.*    -> localStorage (preživljava zatvaranje taba)
//   - byGroup.*  -> localStorage, ključ sufiksovan grupom
//   - note()     -> localStorage, ključ sufiksovan predmetom
import type { ScheduleEntry, RokEntry, CustomRokEntry, DodatTermin } from './types'
import type { PomerenTermin } from './pomereniTermini'
import type { StanjePonude } from './ponudaNotifikacija'

type Kind = 'local' | 'session'

function backend(kind: Kind): Storage | null {
  if (typeof window === 'undefined') return null
  return kind === 'local' ? window.localStorage : window.sessionStorage
}

function getStr(kind: Kind, key: string): string | null {
  return backend(kind)?.getItem(key) ?? null
}

function setStr(kind: Kind, key: string, value: string): void {
  backend(kind)?.setItem(key, value)
}

function removeKey(kind: Kind, key: string): void {
  backend(kind)?.removeItem(key)
}

function getJSON<T>(kind: Kind, key: string, fallback: T): T {
  const raw = backend(kind)?.getItem(key)
  if (raw == null) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function setJSON<T>(kind: Kind, key: string, value: T): void {
  backend(kind)?.setItem(key, JSON.stringify(value))
}

// ---- Accessori (get/set/remove nad jednim ključem) ----

export type StrAccessor = { get(): string | null; set(v: string): void; remove(): void }
export type JsonAccessor<T> = { get(): T; set(v: T): void; remove(): void }
export type FlagAccessor = { get(): boolean; set(): void; remove(): void }

function str(kind: Kind, key: string): StrAccessor {
  return {
    get: () => getStr(kind, key),
    set: (v) => setStr(kind, key, v),
    remove: () => removeKey(kind, key),
  }
}

function json<T>(kind: Kind, key: string, fallback: T): JsonAccessor<T> {
  return {
    get: () => getJSON(kind, key, fallback),
    set: (v) => setJSON(kind, key, v),
    remove: () => removeKey(kind, key),
  }
}

// Boolean flag koji se čuva kao '1' (ili odsutan). Npr. odbačen baner prijave.
function flag(kind: Kind, key: string): FlagAccessor {
  return {
    get: () => getStr(kind, key) === '1',
    set: () => setStr(kind, key, '1'),
    remove: () => removeKey(kind, key),
  }
}

// ---- Javni API ----

// Aktivna sesija (jedan tab). Onboarding upisuje ove; strane ih čitaju.
export const session = {
  group: str('session', 'fon_group'),
  year: str('session', 'fon_year'),
  lastName: str('session', 'fon_lastName'),
  program: str('session', 'fon_program'),
  semester: str('session', 'fon_semester'),
}

// Trajni „zapamćeni" podaci - vraćaju korisnika u raspored bez ponovnog onboardinga.
export const saved = {
  group: str('local', 'fon_saved_group'),
  year: str('local', 'fon_saved_year'),
  program: str('local', 'fon_saved_program'),
  lastName: str('local', 'fon_saved_lastName'),
  semester: str('local', 'fon_saved_semester'),
  // Grupa izabrana ručno (lista grupa, deljeni link), a ne po prezimenu. Takvu
  // grupu aplikacija ne menja sama kad FON izmeni opsege prezimena.
  manualGroup: flag('local', 'fon_saved_group_manual'),
}

// Globalno stanje aplikacije (nije vezano za grupu).
export const app = {
  theme: str('local', 'fon_theme'),
  flipPending: str('local', 'fon_flip_pending'),
  // Aplikacija je sama premestila studenta u drugu grupu jer je FON ispravio
  // opsege prezimena; poruka se prikaže jednom na Rasporedu.
  groupMoved: json<{ from: string; to: string } | null>('local', 'fon_group_moved', null),
  subjectsHistory: json<Record<string, string[]>>('local', 'fon_subjects_history', {}),
  // Ponuda za notifikacije je prikazana u instaliranoj aplikaciji. Od decembra
  // 2026. se samo čita (stari zapisi), a novo stanje je u `ponudaNotif`.
  notifIntroSeen: flag('local', 'fon_notif_intro_seen'),
  // Koliko puta su notifikacije ponuđene i kad poslednji put (v. lib/ponudaNotifikacija).
  ponudaNotif: json<StanjePonude>('local', 'fon_ponuda_notif', { puta: 0, kad: null }),
  // Prvi-put tutorial (feature walkthrough) prikazan ili preskočen, jednom.
  tutorialSeen: flag('local', 'fon_tutorial_seen'),
  // Splash animacija logoa na telefonu je već prikazana (ide samo pri prvoj poseti).
  uvodViden: flag('local', 'fon_uvod_viden'),
  // Opšti feature-tur (deljenje/slika/kalendar/rokovi/notifikacije) na Rasporedu, jednom.
  appTourSeen: flag('local', 'fon_app_tour_seen'),
  // Slajd "idi u Izmenu da izabereš termin" - prikazan (kao deo tura ili
  // samostalno, ako su preneseni/drugosemestralni predmeti dodati kasnije), jednom.
  prevSubjectsIntroSeen: flag('local', 'fon_prev_subjects_intro_seen'),
  // Obaveštenje "novo: FON kalendar u Rokovima" za postojeće korisnike, jednom.
  kalendarIntroSeen: flag('local', 'fon_kalendar_intro_seen'),
  // Slajd "Novo u Izmeni: Moji termini" za postojeće korisnike, jednom.
  mojiTerminiIntroSeen: flag('local', 'fon_moji_termini_intro_seen'),
  // Podaci (grupa, predmeti, dodati termini) koje je backend poslednji put
  // zapamtio uz push pretplatu, da se šalju samo kad se promene (v. lib/push.ts).
  pushPodaci: str('local', 'fon_push_podaci'),
  // Događaji koje je student sam dodao u Rokove (nisu sa FON sajta). Važe za
  // telefon, ne za grupu, pa ostaju i kad se grupa promeni. Čita ih
  // `mojiDogadjaji` (lib/mojiDogadjaji), koji usput pokupi i stare po grupama.
  dogadjaji: json<CustomRokEntry[]>('local', 'fon_custom_rok', []),
  // Izabrani prikazi, da ostanu isti pri sledećem ulasku.
  rokoviFilter: json<'sve' | 'ispiti' | 'kolokvijumi'>('local', 'fon_rokovi_filter', 'sve'),
  rokoviPrikaz: json<'list' | 'calendar'>('local', 'fon_rokovi_prikaz', 'calendar'),
  rasporedPrikaz: json<'grid' | 'list'>('local', 'fon_raspored_prikaz', 'grid'),
  // Kad je baner "Instaliraj aplikaciju" zatvoren (ISO datum); vraća se posle
  // nedelju dana (v. InstallBanner).
  installBannerSkriven: str('local', 'fon_install_banner_skriven'),
  // Rezultat pickDefaultTab-a, zapamćen uz dan za koji je izračunat. Odluka
  // zavisi samo od datuma i rokovi.json-a, pa je u toku istog dana nepromenjena
  // - bez ovoga bi svaki ulazak u aplikaciju čekao mrežu pre preusmerenja
  // (v. app/page.tsx). `awaited` je iz istog razloga tu: semestar koji po
  // rokovima sledi (lib/season), undefined u zapisima od pre nego što je dodat.
  defaultTab: json<{ date: string; dest: '/raspored' | '/rokovi'; awaited?: string | null } | null>(
    'local', 'fon_default_tab', null
  ),
  // Kad je koji rok prvi put viđen ({ 'Junski rok': '2026-06-01' }). Služi samo
  // da se baner prijave prikaže na dan kad rok osvane, a ne zauvek posle toga.
  rokFirstSeen: json<Record<string, string>>('local', 'fon_rok_first_seen', {}),
  // Šta je ovaj telefon već javio za brojanje posetilaca (v. lib/statistika).
  statistika: json<{ prvi: string | null; poslednji: string | null; nedelja?: string | null; izabrao: boolean; notifikacije: boolean; godinaNedelja?: string | null; uredjajNedelja?: string | null; uredjajNotif?: boolean }>(
    'local', 'fon_statistika', { prvi: null, poslednji: null, izabrao: false, notifikacije: false }
  ),
  // Ekrani koje je ovaj telefon već javio danas, da se broji i koliko telefona
  // otvori koji ekran, a ne samo koliko puta (v. lib/statistikaEkrana).
  statistikaEkrana: json<{ dan: string | null; ekrani: string[] }>('local', 'fon_statistika_ekrani', { dan: null, ekrani: [] }),
  // Koraci do izabranih predmeta koje je nov telefon već javio (v. lib/koraci).
  // null: telefon je prvi put ušao pre ovog brojanja, pa se njegovi ne broje.
  statistikaKoraci: json<string[] | null>('local', 'fon_statistika_koraci', null),
  // Baner prijave odbačen za taj rok i taj povod ('novo' | 'uskoro' | 'pocinje'
  // | 'poslednji'). U localStorage, ne u sesiji: odbaci jednom pa da se ne
  // vraća pri svakom otvaranju aplikacije - a naredni povod je zaseban ključ,
  // pa se bitniji podsetnik (poslednji dan) svejedno pojavi.
  dismissedPrijava: (rok: string, povod: string) =>
    flag('local', `fon_dismissed_prijava_${rok}_${povod}`),
}

// Stanje vezano za konkretnu grupu (izbor predmeta, izmene, skriveni termini…).
export const byGroup = {
  subjects: (g: string) => json<Record<string, boolean>>('local', `fon_subjects_${g}`, {}),
  extra: (g: string) => json<DodatTermin[]>('local', `fon_extra_${g}`, []),
  // Otisak rasporeda grupe kad ga je student poslednji put potvrdio (v. lib/izmene).
  videnRaspored: (g: string) =>
    json<{ semester: string; otisak: string[] } | null>('local', `fon_viden_raspored_${g}`, null),
  // Otisak svakog roka kad ga je student poslednji put potvrdio (v. lib/izmeneRokova).
  videniRokovi: (g: string) =>
    json<Record<string, string[]> | null>('local', `fon_videni_rokovi_${g}`, null),
  hidden: (g: string) => json<ScheduleEntry[]>('local', `fon_hidden_${g}`, []),
  // Termini koje je student sam pomerio (v. lib/pomereniTermini).
  pomereni: (g: string) => json<PomerenTermin[]>('local', `fon_pomereni_${g}`, []),
  otherSem: (g: string) => json<string[]>('local', `fon_other_sem_${g}`, []),
  prevSubjects: (g: string) =>
    json<{ year: number; subject: string }[]>('local', `fon_prev_subjects_${g}`, []),
  // Skriveni termini u Rokovima. Do oktobra 2026. su se čuvali posebno za
  // ispite i kolokvijume; stare ključeve jednom spaja `skriveniTermini` (lib/rokovi).
  rokHidden: (g: string) => json<RokEntry[]>('local', `fon_rok_hidden_${g}`, []),
  rokHiddenStaro: (g: string) =>
    (['ispiti', 'kolokvijumi'] as const).map(t => json<RokEntry[]>('local', `fon_rok_hidden_${t}_${g}`, [])),
}

// Događaji su se do decembra 2026. čuvali po grupi; ovo nalazi sve te stare
// ključeve na telefonu, da ih `mojiDogadjaji` (lib/mojiDogadjaji) spoji u jedan.
export function dogadjajiPoGrupama(): JsonAccessor<CustomRokEntry[]>[] {
  const ls = backend('local')
  if (!ls) return []
  return Array.from({ length: ls.length }, (_, i) => ls.key(i))
    .filter((k): k is string => !!k?.startsWith('fon_custom_rok_'))
    .map(k => json<CustomRokEntry[]>('local', k, []))
}

// Lična beleška po predmetu.
export const note = (subject: string): StrAccessor => str('local', `fon_note_${subject}`)

// Reset izbora predmeta na promenu semestra - kredencijali (saved.*) ostaju.
// Isti skup ključeva koji briše lib/semester.ts pri prevrtanju semestra.
export function resetSubjectsForNewSemester(group: string): void {
  byGroup.subjects(group).remove()
  byGroup.otherSem(group).remove()
}
