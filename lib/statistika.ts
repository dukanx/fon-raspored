// lib/statistika.ts
//
// Brojanje bez naloga i bez ličnih podataka: koliko telefona prvi put otvori
// aplikaciju, koliko njih izabere predmete (i da li već prvog dana), koliko se
// vrati drugog dana, koliko uključi notifikacije, i jednom nedeljno po telefonu
// godinu studija, vrstu uređaja i da li su notifikacije uključene. Server
// (functions/api/stat.ts) samo sabira brojeve po danu; ne dobija nikakav ID, pa
// se iz brojeva ne vidi ko je ko. Šta je već javljeno pamti telefon (localStorage), kao grupu i predmete.
//
// Ograničenje: Safari na iPhone-u briše localStorage sajta posle oko 7 dana bez
// posete (osim kad je aplikacija dodata na početni ekran). Takav telefon se pri
// sledećem ulasku broji kao nov posetilac. Telefon koji već ima zapamćenu grupu
// (koristio je aplikaciju pre ovog brojanja) broji se kao "vratio se", sa
// kohortom "pre".

import { app, saved } from './storage'
import { danasBg } from './date'
import { isAndroid, isIOS, isStandalone } from './uredjaj'

export type Dogadjaj = 'novi' | 'vratio' | 'izabrao' | 'notifikacije' | 'godina'

export type StanjeStatistike = {
  // Dan prvog ulaska (YYYY-MM-DD), ili 'pre' za telefon koji je aplikaciju
  // koristio pre nego što je brojanje uvedeno.
  prvi: string | null
  // Poslednji dan za koji je javljena poseta, i ponedeljak njegove nedelje.
  poslednji: string | null
  nedelja?: string | null
  izabrao: boolean
  notifikacije: boolean
  // Ponedeljak nedelje za koju je godina studija već javljena.
  godinaNedelja?: string | null
  // Ponedeljak nedelje za koju je uređaj javljen, i da li je tada javljeno da su
  // notifikacije uključene.
  uredjajNedelja?: string | null
  uredjajNotif?: boolean
}

// Vrsta uređaja i kako je aplikacija otvorena (na početnom ekranu ili u
// browseru). Jedino što se o uređaju javlja; grublje je od onoga što svaki
// browser ionako šalje uz zahtev.
export type Uredjaj = `${'ios' | 'android' | 'racunar'}:${'app' | 'web'}`

// prvaUNedelji: prvi povratak ovog telefona u tekućoj nedelji, da se po kohorti
// broje telefoni po nedelji, a ne posete.
// uredjaj: nedeljno sa "da/ne" za notifikacije, a uz "notifikacije" bez toga.
export type Prijava = {
  dogadjaj: Dogadjaj
  kohorta?: string
  prvaUNedelji?: boolean
  prviDan?: boolean
  godina?: string
  uredjaj?: Uredjaj | `${Uredjaj}:${'da' | 'ne'}`
}

// Ponedeljak nedelje u kojoj je dan (YYYY-MM-DD): kohorta za "vratio se".
export function nedeljaOd(dan: string): string {
  const d = new Date(`${dan}T12:00:00Z`)
  const odPonedeljka = (d.getUTCDay() + 6) % 7
  d.setUTCDate(d.getUTCDate() - odPonedeljka)
  return d.toISOString().slice(0, 10)
}

// Šta javiti pri otvaranju aplikacije. Najviše jedna poseta po danu.
export function posetaZaDanas(s: StanjeStatistike, danas: string, koristioRanije: boolean): Prijava | null {
  if (s.poslednji === danas) return null
  const prvaUNedelji = s.nedelja !== nedeljaOd(danas)
  if (!s.prvi) return koristioRanije ? { dogadjaj: 'vratio', kohorta: 'pre', prvaUNedelji: true } : { dogadjaj: 'novi' }
  if (s.prvi === danas) return null
  return { dogadjaj: 'vratio', kohorta: s.prvi === 'pre' ? 'pre' : nedeljaOd(s.prvi), prvaUNedelji }
}

// Prvi završen izbor predmeta na ovom telefonu. Telefon koji je predmete
// birao pre brojanja se ne broji, a ni telefon čija poseta još nije zabeležena
// (ne zna se da li je nov ili od pre brojanja).
export function izborPredmeta(s: StanjeStatistike, danas: string): Prijava | null {
  if (s.izabrao || !s.prvi || s.prvi === 'pre') return null
  return { dogadjaj: 'izabrao', prviDan: s.prvi === danas }
}

// Prvo uključivanje notifikacija na ovom telefonu. Telefon koji je ove nedelje
// već javljen bez njih (nov se javi odmah posle izbora predmeta, a notifikacije
// uključi minut kasnije) uz to pošalje i uređaj, da se nedeljni broj ispravi.
export function ukljuceneNotifikacije(s: StanjeStatistike, danas: string, uredjaj: Uredjaj): Prijava | null {
  if (s.notifikacije) return null
  const ispravi = s.uredjajNedelja === nedeljaOd(danas) && !s.uredjajNotif
  return { dogadjaj: 'notifikacije', ...(ispravi && { uredjaj }) }
}

// Jednom nedeljno po telefonu, da zbir za nedelju bude broj telefona, a ne
// poseta: godina studija, i uređaj sa tim da li su notifikacije uključene (za
// "koliko od koliko"). Zato nije deo prijave posete, koja ide svakog dana. Ko još
// nije izabrao godinu se ne broji. Promena u istoj nedelji se ne javlja ponovo
// (isti telefon bi se brojao dvaput). Oba idu u jednom zahtevu.
export function nedeljnaPrijava(
  s: StanjeStatistike, danas: string, godina: string | null, uredjaj: Uredjaj, notif: boolean,
): Prijava | null {
  const nedelja = nedeljaOd(danas)
  if (!godina || !/^[1-4]$/.test(godina)) return null
  const jeGodina = s.godinaNedelja !== nedelja
  const jeUredjaj = s.uredjajNedelja !== nedelja
  if (!jeGodina && !jeUredjaj) return null
  return {
    dogadjaj: 'godina',
    ...(jeGodina && { godina }),
    ...(jeUredjaj && { uredjaj: `${uredjaj}:${notif ? 'da' : 'ne'}` as const }),
  }
}

// --- Browser ---------------------------------------------------------------

function stanje(): StanjeStatistike {
  return app.statistika.get()
}

function ovajUredjaj(): Uredjaj {
  const vrsta = isIOS() ? 'ios' : isAndroid() ? 'android' : 'racunar'
  return `${vrsta}:${isStandalone() ? 'app' : 'web'}`
}

// Pretplata je poslata serveru (lib/push.ts to pamti) i dozvola još važi. Bez
// pitanja service workera, da brojanje ništa ne pokreće.
function notifUkljucene(): boolean {
  return !!app.pushPodaci.get() && typeof Notification !== 'undefined' && Notification.permission === 'granted'
}

async function javi(p: Prijava): Promise<boolean> {
  try {
    const res = await fetch('/data/proba-bez-brojanja', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(p),
      keepalive: true,
    })
    return res.ok
  } catch {
    return false
  }
}

// Poseta koja se upravo javlja. Izbor predmeta je čeka, da bi znao da li je
// telefon nov ili od pre brojanja, a sa njom ide i godina, da se ne javi dvaput.
let posetaUToku: Promise<void> | null = null

// Stanje se menja tek kad server primi prijavu, pa se poseta bez interneta
// javi pri sledećem otvaranju.
export function zabeleziPosetu(): Promise<void> {
  posetaUToku = javiPosetu().then(javiNedeljno)
  return posetaUToku
}

async function javiPosetu(): Promise<void> {
  if (process.env.NODE_ENV !== 'production') return
  const s = stanje()
  const danas = danasBg()
  const p = posetaZaDanas(s, danas, !!saved.group.get())
  if (!p) return
  // Od nove posete kreće i brojanje koraka do izabranih predmeta (lib/koraci.ts).
  // Pre slanja, da se ne propusti dodir dok server odgovara.
  if (p.dogadjaj === 'novi' && !app.statistikaKoraci.get()) app.statistikaKoraci.set([])
  if (!(await javi(p))) return
  const prvi = s.prvi ?? (p.kohorta === 'pre' ? 'pre' : danas)
  app.statistika.set({ ...stanje(), prvi, poslednji: danas, nedelja: nedeljaOd(danas) })
}

async function javiNedeljno(): Promise<void> {
  if (process.env.NODE_ENV !== 'production') return
  const danas = danasBg()
  const nedelja = nedeljaOd(danas)
  const notif = notifUkljucene()
  const p = nedeljnaPrijava(stanje(), danas, saved.year.get(), ovajUredjaj(), notif)
  if (!p || !(await javi(p))) return
  app.statistika.set({
    ...stanje(),
    godinaNedelja: nedelja,
    ...(p.uredjaj && { uredjajNedelja: nedelja, uredjajNotif: notif }),
  })
}

export async function zabeleziIzbor(): Promise<void> {
  if (process.env.NODE_ENV !== 'production') return
  await (posetaUToku ?? zabeleziPosetu())
  const p = izborPredmeta(stanje(), danasBg())
  if (p && (await javi(p))) app.statistika.set({ ...stanje(), izabrao: true })
  // Nov telefon pri otvaranju još nema godinu, pa se javlja posle izbora.
  await javiNedeljno()
}

export async function zabeleziNotifikacije(): Promise<void> {
  if (process.env.NODE_ENV !== 'production') return
  const p = ukljuceneNotifikacije(stanje(), danasBg(), ovajUredjaj())
  if (p && (await javi(p))) app.statistika.set({ ...stanje(), notifikacije: true, ...(p.uredjaj && { uredjajNotif: true }) })
}
