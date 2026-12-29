'use client'

import { useState, useEffect, useRef, useSyncExternalStore } from 'react'
import { useRouter } from 'next/navigation'
import type { SemesterData, ScheduleEntry, DodatTermin, RokData, RokEntry, CustomRokEntry } from '@/lib/types'
import { getScheduleForGroup, fetchYearBothSemesters, entryKey, mergeSameSlot, DAYS, DAY_SHORT, SLOT_LABEL } from '@/lib/schedule'
import { primeniPomerene, nepomereni, novTermin, pomeri, type NovoMesto, type PomerenTermin } from '@/lib/pomereniTermini'
import { app, session, saved, byGroup } from '@/lib/storage'
import { opisVrste, poDatumu, predmetiRokova, rokEntryKey, skriveniTermini, type Termin } from '@/lib/rokovi'
import { mojiDogadjaji } from '@/lib/mojiDogadjaji'
import { danasBg, formatDateSr } from '@/lib/date'
import { postaviTemu, useTema, type Tema } from '@/lib/theme'
import FeedbackButton from '@/components/FeedbackButton'
import NotificationBell from '@/components/NotificationBell'
import ZaglavljeTaba from '@/components/ZaglavljeTaba'
import DogadjajForma, { type DogadjajCilj } from '@/components/DogadjajForma'
import { Red, RedSaKontrolom, RedSklopiv, Sekcija, Stavka, StavkaDugme, STAVKE } from '@/components/Lista'
import {
  IconAuto, IconBook, IconCalendarPlus, IconClock, IconGrupa,
  IconHidden, IconMoon, IconPlus, IconPlusCircle, IconPomeri, IconSparkle, IconSun, type IconProps,
} from '@/components/Ikone'
import OfflineNotice from '@/components/OfflineNotice'
import Expand from '@/components/Expand'
import SklopiviRed from '@/components/SklopiviRed'
import MiniWeek from '@/components/MiniWeek'
import PomeriTermin from '@/components/PomeriTermin'
import { najboljiPar, razlogPoSablonu, type Par } from '@/lib/predlog'
import { AnimatePresence, motion } from 'motion/react'
import { stagger } from '@/lib/stagger'
import { useEkran } from '@/lib/statistikaEkrana'

// Okvir unutar staklene sekcije: bez senke i zamućenja, jer staklo na staklu ne valja.
const OKVIR = 'rounded-xl border border-[#024c7d]/10 bg-white/50 dark:border-white/10 dark:bg-white/[0.04]'

const TEME = [
  ['auto', 'Automatski, kao telefon', IconAuto],
  ['light', 'Svetla tema', IconSun],
  ['dark', 'Tamna tema', IconMoon],
] as const satisfies readonly (readonly [Tema, string, (p: IconProps) => React.JSX.Element])[]

// "sala 09", ali "Amfiteatar 5" (ne "sala Amfiteatar 5").
const sala = (room: string) => (/^\d/.test(room) ? `sala ${room}` : room)
const VRSTA = { P: 'predavanje', V: 'vežbe' } as const
// "Sreda 18:15, predavanje, sala 15"
const opisTermina = (e: ScheduleEntry) => `${e.day} ${e.start}, ${VRSTA[e.type_short]}, ${sala(e.room)}`
const opisRoka = (e: Termin) =>
  [`${formatDateSr(e.date)} u ${e.start}`, opisVrste(e).toLowerCase()].filter(Boolean).join(', ')

// Redovi koji se raširuju. Stanje je po redu, pa ih može biti otvoreno više.
type RedKljuc = 'moji' | 'dodaj' | 'dodati' | 'skriveni' | 'pomereni' | 'dogadjaji' | 'skriveniRokovi'

// Stabilan ključ za termin (bez indeksa), da bi animacija izlaska pogodila
// baš obrisani red. Duplikati dobijaju redni broj.
function terminKeys(list: ScheduleEntry[]): string[] {
  const seen: Record<string, number> = {}
  return list.map(e => {
    const base = `${e.subject}|${e.day}|${e.start}|${e.type_short}|${e.room}`
    seen[base] = (seen[base] ?? 0) + 1
    return `${base}#${seen[base]}`
  })
}

// Predlog: izabrani termini (već čekirani u listi) i razlog; `pise` dok AI
// prepričava razlog po šablonu.
type Predlog = Par & { razlog: string; pise: boolean }

export default function PreneseniPage() {
  useEkran('preneseni')
  const router = useRouter()
  const tema = useTema()
  const [godina, setGodina] = useState<number | null>(null)
  const isHydrated = useSyncExternalStore(() => () => { }, () => true, () => false)
  const mojaGrupa = isHydrated ? session.group.get() : null
  const mojaGodina = isHydrated ? session.year.get() : null
  const mojSemestar = isHydrated ? session.semester.get() : null
  const mojSmer = isHydrated ? (session.program.get() ?? saved.program.get()) : null
  // Smer poslednje promene godine (-1 ka manjoj, 1 ka većoj, 0 bez klizanja):
  // lista predmeta ulazi sa te strane, kao meseci u kalendaru Rokova.
  const [godinaDir, setGodinaDir] = useState(0)
  const [predmeti, setPredmeti] = useState<string[]>([])
  const [odabraniPredmet, setOdabraniPredmet] = useState('')
  const [trenutniRaspored, setTrenutniRaspored] = useState<ScheduleEntry[]>([])
  const [dostupniTermini, setDostupniTermini] = useState<ScheduleEntry[]>([])
  const [preporuka, setPreporuka] = useState<Predlog | null>(null)
  // Liste termina imaju svoj skrol; izabran termin (npr. iz AI predloga) se
  // dovede u vid pomeranjem samo te liste, ne cele stranice.
  const listaPRef = useRef<HTMLDivElement>(null)
  const listaVRef = useRef<HTMLDivElement>(null)
  const predlogId = useRef(0)
  const [loadingData, setLoadingData] = useState(false)
  const [godineData, setGodineData] = useState<Record<number, SemesterData>>({})
  const [odabranoPredavanje, setOdabranoPredavanje] = useState<ScheduleEntry | null>(null)
  const [odabraneVezbe, setOdabraneVezbe] = useState<ScheduleEntry | null>(null)
  const [dodato, setDodato] = useState(false)
  const [extraTermini, setExtraTermini] = useState<DodatTermin[]>([])
  const [hiddenTermini, setHiddenTermini] = useState<ScheduleEntry[]>([])
  const [pomereni, setPomereni] = useState<PomerenTermin[]>([])
  const [otvoreni, setOtvoreni] = useState<Partial<Record<RedKljuc, boolean>>>({})
  const [pomeranje, setPomeranje] = useState<ScheduleEntry | null>(null)
  const [prevSubjects, setPrevSubjects] = useState<{ year: number; subject: string }[]>([])
  const [predmetSearch, setPredmetSearch] = useState('')
  // Rokovi: skriveni termini i događaji koje je student sam dodao.
  const [skriveniRokovi, setSkriveniRokovi] = useState<RokEntry[]>([])
  const [dogadjaji, setDogadjaji] = useState<CustomRokEntry[]>([])
  const [dogadjajCilj, setDogadjajCilj] = useState<DogadjajCilj | null>(null)
  const [predmetiZaDogadjaj, setPredmetiZaDogadjaj] = useState<string[]>([])
  const [loadError, setLoadError] = useState(false)

  const red = (kljuc: RedKljuc) => ({
    open: !!otvoreni[kljuc],
    onToggle: () => setOtvoreni(o => ({ ...o, [kljuc]: !o[kljuc] })),
  })
  // Kad se red isprazni on nestaje, pa sledeći put treba da se pojavi skupljen.
  const skupiAkoJePrazan = (kljuc: RedKljuc, preostalo: unknown[]) => {
    if (preostalo.length === 0) setOtvoreni(o => ({ ...o, [kljuc]: false }))
  }

  async function refreshTrenutniRaspored(nextExtra: ScheduleEntry[]) {
    const group = session.group.get()
    const year = session.year.get()
    if (!group || !year) return

    // Offline bi ovde bacio unhandled rejection usred event handlera i tiho
    // preskočio setTrenutniRaspored - zato try/catch.
    let data: SemesterData
    try {
      const res = await fetch(`/data/${year}god.json`)
      if (!res.ok) return
      data = await res.json()
    } catch {
      return
    }

    const all = getScheduleForGroup(data, group)
    const savedSubjects = byGroup.subjects(group).get()
    const hasSaved = Object.keys(savedSubjects).length > 0
    let baseFiltered = hasSaved
      ? all.filter(e => savedSubjects[e.subject] !== false)
      : all

    const naSvomBloku = nepomereni(nextExtra, byGroup.pomereni(group).get())
    baseFiltered = baseFiltered.filter(b => {
      const gaziGaVreme = naSvomBloku.some(ex => ex.day === b.day && ex.start === b.start)
      const gaziGaPredmet = nextExtra.some(ex => ex.subject === b.subject && ex.type_short === b.type_short)
      return !gaziGaVreme && !gaziGaPredmet
    })

    setTrenutniRaspored(primeniPomerene([...baseFiltered, ...nextExtra], byGroup.pomereni(group).get()))
  }

  useEffect(() => {
    const group = session.group.get()
    const year = session.year.get()
    if (!group || !year) { router.replace('/'); return }

    fetch(`/data/${year}god.json`)
      .then(r => { if (!r.ok) throw new Error('http'); return r.json() })
      .then((data: SemesterData) => {
        const all = getScheduleForGroup(data, group)
        const savedSubjects = byGroup.subjects(group).get()
        const hasSaved = Object.keys(savedSubjects).length > 0
        let baseFiltered = hasSaved
          ? all.filter(e => savedSubjects[e.subject] !== false)
          : all

        const extraEntries = byGroup.extra(group).get()
        if (extraEntries.length > 0) {
          // Automatsko gaženje: sakrij redovne predmete po VREMENU i po PREDMETU
          const naSvomBloku = nepomereni(extraEntries, byGroup.pomereni(group).get())
          baseFiltered = baseFiltered.filter(b => {
            const gaziGaVreme = naSvomBloku.some(ex => ex.day === b.day && ex.start === b.start)
            const gaziGaPredmet = extraEntries.some(ex => ex.subject === b.subject && ex.type_short === b.type_short)
            return !gaziGaVreme && !gaziGaPredmet
          })

          baseFiltered = [...baseFiltered, ...extraEntries]
        }
        setTrenutniRaspored(primeniPomerene(baseFiltered, byGroup.pomereni(group).get()))
      })
      .catch(() => setLoadError(true))

    setExtraTermini(byGroup.extra(group).get())
    setHiddenTermini(byGroup.hidden(group).get())
    setPomereni(byGroup.pomereni(group).get())
    setPrevSubjects(byGroup.prevSubjects(group).get())
    setSkriveniRokovi(skriveniTermini(group, danasBg()))
    setDogadjaji(mojiDogadjaji())
  }, [router])

  function sakrijTermin(e: ScheduleEntry) {
    const novi = [...hiddenTermini, e]
    setHiddenTermini(novi)
    byGroup.hidden(session.group.get() ?? '').set(novi)
  }

  function vratiTermin(index: number) {
    const group = session.group.get() ?? ''
    const novi = hiddenTermini.filter((_, i) => i !== index)
    setHiddenTermini(novi)
    if (novi.length === 0) byGroup.hidden(group).remove()
    else byGroup.hidden(group).set(novi)
    skupiAkoJePrazan('skriveni', novi)
  }

  function vratiPomeren(index: number) {
    const group = session.group.get() ?? ''
    const p = pomereni[index]
    const novi = pomereni.filter((_, i) => i !== index)
    setPomereni(novi)
    if (novi.length === 0) byGroup.pomereni(group).remove()
    else byGroup.pomereni(group).set(novi)
    setTrenutniRaspored(r => r.map(e => (entryKey(e) === entryKey(novTermin(p)) ? p.od : e)))
    skupiAkoJePrazan('pomereni', novi)
  }

  function sacuvajPomeranje(e: ScheduleEntry, novo: NovoMesto) {
    const next = pomeri(pomereni, e, novo)
    setPomereni(next)
    byGroup.pomereni(session.group.get() ?? '').set(next)
    setPomeranje(null)
    void refreshTrenutniRaspored(extraTermini)
  }

  function sacuvajDodate(novi: DodatTermin[]) {
    const group = session.group.get() ?? ''
    setExtraTermini(novi)
    if (novi.length === 0) byGroup.extra(group).remove()
    else byGroup.extra(group).set(novi)
    void refreshTrenutniRaspored(novi)
    skupiAkoJePrazan('dodati', novi)
  }

  function vratiRok(e: RokEntry) {
    const novi = skriveniRokovi.filter(h => rokEntryKey(h) !== rokEntryKey(e))
    setSkriveniRokovi(novi)
    byGroup.rokHidden(session.group.get() ?? '').set(novi)
    skupiAkoJePrazan('skriveniRokovi', novi)
  }

  function otvoriDogadjaj(cilj: DogadjajCilj) {
    setDogadjajCilj(cilj)
    if (predmetiZaDogadjaj.length > 0) return
    // Nazivi predmeta su samo predlog dok se kuca; bez mreže forma radi i bez njih.
    fetch('/data/rokovi.json')
      .then(r => (r.ok ? r.json() : []))
      .then((d: RokData[]) => { if (Array.isArray(d)) setPredmetiZaDogadjaj(predmetiRokova(d)) })
      .catch(() => {})
  }

  function sacuvajDogadjaje(novi: CustomRokEntry[]) {
    setDogadjaji(novi)
    app.dogadjaji.set(novi)
    setDogadjajCilj(null)
    skupiAkoJePrazan('dogadjaji', novi.filter(e => e.date >= danasBg()))
  }

  async function handleGodinaSelect(g: number, autoSelect?: string) {
    setGodinaDir(godina && g !== godina ? Math.sign(g - godina) : 0)
    setGodina(g)
    setOdabraniPredmet(autoSelect ?? '')
    setPredmeti([])
    setDostupniTermini([])
    setPreporuka(null)
    setOdabranoPredavanje(null)
    setOdabraneVezbe(null)
    setDodato(false)
    setPredmetSearch('')

    let data = godineData[g]
    if (!data) {
      setLoadingData(true)
      try {
        // Oba semestra (zimski + letnji), ne samo trenutno "živi" ${g}god.json -
        // inače predmet iz semestra koji trenutno nije aktivan ne može da se nađe.
        const entries = await fetchYearBothSemesters(g)
        data = { semester: '', year: g, groups: {}, entries }
        setGodineData(prev => ({ ...prev, [g]: data as SemesterData }))
      } finally {
        setLoadingData(false)
      }
    }

    const unique = [...new Set(data.entries.map(e => e.subject))].sort()
    setPredmeti(unique)

    if (autoSelect) {
      setOdabraniPredmet(autoSelect)
      setDostupniTermini(data.entries.filter(e => e.subject === autoSelect))
    }
  }

  function handlePredmetSelect(predmet: string) {
    setOdabraniPredmet(predmet)
    setPredmetSearch('')
    setPreporuka(null)
    setOdabranoPredavanje(null)
    setOdabraneVezbe(null)
    setDodato(false)

    if (!godina || !godineData[godina]) return

    const termini = godineData[godina].entries.filter(e => e.subject === predmet)
    setDostupniTermini(termini)
  }

  function clearSelectedSubject() {
    setGodina(null)
    setOdabraniPredmet('')
    setPredmeti([])
    setDostupniTermini([])
    setPredmetSearch('')
    setPreporuka(null)
    setOdabranoPredavanje(null)
    setOdabraneVezbe(null)
    setDodato(false)
  }

  // Zatvaranje reda poništava započet izbor.
  function prebaciDodaj() {
    if (otvoreni.dodaj) clearSelectedSubject()
    red('dodaj').onToggle()
  }

  function handlePrevSubjectClick(item: { year: number; subject: string }) {
    if (godina === item.year && odabraniPredmet === item.subject) {
      clearSelectedSubject()
      return
    }
    void handleGodinaSelect(item.year, item.subject)
  }

  useEffect(() => {
    for (const list of [listaPRef.current, listaVRef.current]) {
      const sel = list?.querySelector<HTMLElement>('[data-sel="true"]')
      if (!list || !sel) continue
      // Lista je `relative`, pa je offsetTop termina meren od vrha liste.
      const top = sel.offsetTop
      if (top < list.scrollTop || top + sel.offsetHeight > list.scrollTop + list.clientHeight) {
        list.scrollTo({ top: Math.max(0, top - 8), behavior: 'smooth' })
      }
    }
  }, [odabranoPredavanje, odabraneVezbe])

  async function getPreporuka() {
    if (!odabraniPredmet || !dostupniTermini.length) return
    // Termine bira algoritam (tačan, trenutan, radi i offline) i odmah ih
    // čekira; "Dodaj" ih upisuje, a student i dalje može da promeni izbor.
    const par = najboljiPar(vidljiviRaspored, terminiPredavanja, terminiVezbi)
    setOdabranoPredavanje(par.p)
    setOdabraneVezbe(par.v)
    setDodato(false)

    // Razlog piše AI iz činjenica (razlog po šablonu). Dok piše, kartica
    // pokazuje liniju koja pulsira; ako ne odgovori za 3 s (offline, greška),
    // ostaje šablon. Zakasneli odgovor za stariji predlog se odbacuje.
    const sablon = razlogPoSablonu(vidljiviRaspored, par)
    const id = ++predlogId.current
    setPreporuka({ ...par, razlog: '', pise: true })
    let razlog = sablon
    try {
      const res = await fetch('/api/preneseni', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ predmet: odabraniPredmet, cinjenice: sablon }),
        signal: AbortSignal.timeout(3000),
      })
      const data: { razlog: string | null } = await res.json()
      if (data.razlog) razlog = data.razlog
    } catch {
      // ostaje šablon
    }
    if (id === predlogId.current) setPreporuka(prev => prev && { ...prev, razlog, pise: false })
  }


  // Više ne filtriramo izlaz, već nudimo SVE
  const terminiPredavanja = dostupniTermini.filter(e => e.type_short === 'P')
  const terminiVezbi = dostupniTermini.filter(e => e.type_short === 'V')
  const trebaPredavanje = terminiPredavanja.length > 0
  const trebaVezbe = terminiVezbi.length > 0
  const canAdd = odabranoPredavanje !== null || odabraneVezbe !== null
  const extraKeys = terminKeys(extraTermini)
  const hiddenKeys = terminKeys(hiddenTermini)
  // Raspored kakav student stvarno vidi: bez termina koje je sakrio (isti ključ
  // kao na Rasporedu). Ide AI-ju, oznakama "Menja:" i pregledu nedelje.
  const skriveni = new Set(hiddenTermini.map(entryKey))
  const vidljiviRaspored = trenutniRaspored.filter(e => !skriveni.has(entryKey(e)))
  const mojiTermini = mergeSameSlot(vidljiviRaspored)
    .sort((a, b) => DAYS.indexOf(a.day) - DAYS.indexOf(b.day) || a.start.localeCompare(b.start))
  const pomereniKeys = new Set(pomereni.map(p => entryKey(novTermin(p))))
  const danas = danasBg()
  const predstojeci = dogadjaji.filter(e => e.date >= danas).sort(poDatumu)
  const bezTermina = prevSubjects.filter(p => !extraTermini.some(e => e.subject === p.subject)).map(p => p.subject)
  const izPrecice = !!odabraniPredmet && prevSubjects.some(p => p.subject === odabraniPredmet && p.year === godina)
  const brojPredmeta = mojaGrupa ? Object.values(byGroup.subjects(mojaGrupa).get()).filter(Boolean).length : 0


  return (
    <main className="min-h-screen pb-32 sm:pb-12">
      <header className="mx-auto max-w-6xl px-3 pt-3 sm:px-6 sm:pt-8">
        <ZaglavljeTaba naslov="Izmena">
          <FeedbackButton />
        </ZaglavljeTaba>
      </header>

      <div className="mx-auto max-w-lg space-y-6 px-3 pt-5 pb-3 sm:px-4 sm:pt-8">

        {/* Važi za sve tabove. Grupa vodi na podatke sa početne (godina, smer,
            prezime), već popunjene. */}
        <Sekcija style={stagger(0, 50)} className="anim-up">
          <Red
            ikona={IconGrupa}
            naslov={mojaGrupa ? `Grupa ${mojaGrupa}` : 'Grupa'}
            opis={[mojSmer, mojaGodina && `${mojaGodina}. godina`, mojSemestar?.toLowerCase()].filter(Boolean).join(', ') || '\u00a0'}
            onClick={() => router.push('/?edit=1')}
          />
          <Red
            ikona={IconBook}
            naslov="Moji predmeti"
            opis={[brojPredmeta && `Izabrano ${brojPredmeta}`, prevSubjects.length && `iz prošlih godina ${prevSubjects.length}`].filter(Boolean).join(', ') || undefined}
            onClick={() => router.push('/izborni?od=izmena')}
          />
        </Sekcija>

        {loadError ? <OfflineNotice /> : (
          <Sekcija naslov="Raspored" style={stagger(1, 50)} className="anim-up">
            {/* Pomeranje (isti popup kao na Rasporedu) i skrivanje. */}
            <RedSklopiv ikona={IconClock} naslov="Moji termini" {...red('moji')}>
              <div className={`${STAVKE} max-h-72 divide-y divide-[#024c7d]/10 overflow-y-auto dark:divide-white/10`}>
                <AnimatePresence initial={false}>
                  {mojiTermini.map(e => (
                    <SklopiviRed key={entryKey(e)}>
                      <Stavka naslov={e.subject} opis={`${opisTermina(e)}${pomereniKeys.has(entryKey(e)) ? ', pomeren' : ''}`}>
                        <button
                          onClick={() => setPomeranje(e)}
                          aria-label={`Pomeri termin: ${e.subject}, ${VRSTA[e.type_short]}`}
                          className="no-hover-lift flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-gray-500 transition-colors hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-100"
                        >
                          <IconPomeri className="h-[18px] w-[18px]" />
                        </button>
                        <button
                          onClick={() => sakrijTermin(e)}
                          aria-label={`Sakrij termin: ${e.subject}, ${VRSTA[e.type_short]}`}
                          className="no-hover-lift flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-gray-500 transition-colors hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-100"
                        >
                          <IconHidden className="h-[18px] w-[18px]" />
                        </button>
                      </Stavka>
                    </SklopiviRed>
                  ))}
                </AnimatePresence>
                {mojiTermini.length === 0 && <p className="py-3 text-sm text-gray-500 dark:text-gray-400">Nema termina.</p>}
              </div>
            </RedSklopiv>

            <RedSklopiv
              ikona={IconCalendarPlus}
              naslov="Dodaj ili promeni termin"
              opis={bezTermina.length > 0 ? `Iz prošlih godina: ${bezTermina.join(', ')}` : undefined}
              open={red('dodaj').open}
              onToggle={prebaciDodaj}
            >
              <div className="space-y-5 border-t border-[#024c7d]/10 p-4 dark:border-white/10">
                {/* Prečica do predmeta iz prošlih godina (biraju se u Mojim predmetima). */}
                {prevSubjects.length > 0 && (
                  <div>
                    <p className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">Iz prošlih godina</p>
                    <div className="flex flex-wrap gap-1.5">
                      {prevSubjects.map((p, i) => {
                        const active = odabraniPredmet === p.subject && godina === p.year
                        return (
                          <button
                            key={i}
                            onClick={() => handlePrevSubjectClick(p)}
                            className={`btn-lift inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-medium
                              ${active
                                ? 'bg-[#024c7d] text-white border-[#024c7d] shadow-sm dark:bg-[#60c3ad] dark:text-[#024c7d] dark:border-[#60c3ad]'
                                : 'bg-white/70 text-gray-600 border-[#024c7d]/15 hover:bg-white/80 dark:bg-gray-900/55 dark:text-gray-300 dark:border-white/20'}`}
                          >
                            <span className="text-gray-400 dark:text-gray-500 font-normal">{p.year}.</span>
                            {p.subject}
                            {!active && <IconPlus className="h-3 w-3 shrink-0 opacity-50" />}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}

                {/* Godina i predmet. Kad je izabran predmet iz prečice iznad, ovo se
                    skloni, da se ne ponavlja ono što se već vidi. */}
                <Expand open={!izPrecice}>
                  <div className="space-y-5">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                        Godina
                      </label>
                      <div className="grid grid-cols-4 gap-2">
                        {[1, 2, 3, 4].map(g => (
                          <button
                            key={g}
                            onClick={() => handleGodinaSelect(g)}
                            className={`btn-lift relative py-2 rounded-full text-sm font-medium border transition-colors duration-300
                              bg-white/70 border-[#024c7d]/15 hover:bg-white/80 dark:bg-gray-900/55 dark:border-white/20 dark:hover:bg-gray-800/70
                              ${godina === g ? 'text-white dark:text-[#024c7d]' : 'text-gray-700 dark:text-gray-300'}`}
                          >
                            {/* Oznaka izabrane godine klizi sa dugmeta na dugme. */}
                            {godina === g && (
                              <motion.span
                                layoutId="godinaPill"
                                className="absolute -inset-px rounded-full bg-[#024c7d] shadow-sm dark:bg-[#60c3ad]"
                                transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                              />
                            )}
                            <span className="relative">{g}.</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Predmet */}
                    {godina && (
                      <div
                        key={godina}
                        className={godinaDir > 0 ? 'month-in-next' : godinaDir < 0 ? 'month-in-prev' : undefined}
                      >
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                          Predmet
                        </label>
                        {loadingData ? (
                          // Iste visine kao pretraga i lista ispod, da sadržaj ne
                          // poskoči dok se godina učitava.
                          <div className="space-y-1.5">
                            <div className="h-10 rounded-xl bg-white/60 dark:bg-gray-800/68 animate-pulse" />
                            <div className="h-44 rounded-xl bg-white/60 dark:bg-gray-800/68 animate-pulse" />
                          </div>
                        ) : odabraniPredmet ? (
                          <div className="flex items-center justify-between rounded-xl border border-[#024c7d]/15 bg-white/70 px-3 py-2.5 dark:border-white/20 dark:bg-gray-900/65">
                            <span className="text-sm text-gray-900 dark:text-gray-100 truncate">{odabraniPredmet}</span>
                            <button
                              onClick={() => { setGodinaDir(0); setOdabraniPredmet(''); setDostupniTermini([]); setPreporuka(null); setOdabranoPredavanje(null); setOdabraneVezbe(null) }}
                              className="text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 shrink-0 ml-2 transition-colors"
                            >
                              Promeni
                            </button>
                          </div>
                        ) : (
                          // Pri promeni godine klizi ceo blok, pa lista nema svoj ulaz.
                          <div className={`space-y-1.5 ${godinaDir ? '' : 'anim-up'}`}>
                            <input
                              type="text"
                              value={predmetSearch}
                              onChange={e => setPredmetSearch(e.target.value)}
                              placeholder="Pretraži predmet..."
                              className="w-full h-10 px-3 rounded-xl border border-[#024c7d]/15 dark:border-white/20 text-sm
                                         text-gray-900 dark:text-gray-100 bg-white/70 dark:bg-gray-900/65
                                         focus:outline-none focus:ring-2 focus:ring-[#024c7d] dark:focus:ring-[#60c3ad]
                                         placeholder:text-gray-400 dark:placeholder:text-gray-500"
                            />
                            <div className="max-h-44 overflow-y-auto rounded-xl border border-[#024c7d]/15 dark:border-white/20 divide-y divide-[#024c7d]/10 dark:divide-white/10 bg-white/60 dark:bg-gray-900/55">
                              {predmeti
                                .filter(p => p.toLowerCase().includes(predmetSearch.toLowerCase()))
                                .map(p => (
                                  <div
                                    key={p}
                                    onClick={() => handlePredmetSelect(p)}
                                    className="cursor-pointer px-3 py-2 text-sm text-gray-900 transition-colors hover:bg-white/70 dark:text-gray-100 dark:hover:bg-gray-800/65"
                                  >
                                    {p}
                                  </div>
                                ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </Expand>

                {/* Dostupni termini */}
                {dostupniTermini.length > 0 && (
                  // Ključ je predmet: za svaki novi predmet termini ulaze iznova.
                  <div key={odabraniPredmet} className="anim-up space-y-4">
                    {terminiPredavanja.length > 0 && (
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                          Predavanja (P)
                        </label>
                        <div ref={listaPRef} className="relative space-y-1 max-h-48 overflow-y-auto">
                          {terminiPredavanja.map((e, i) => {
                            const preklapanje = vidljiviRaspored.find(r => r.day === e.day && r.start === e.start)
                            return (
                              <label
                                key={`p-${i}`}
                                data-sel={odabranoPredavanje === e}
                                style={stagger(i, 30, 8, 60)}
                                className={`anim-up flex items-center gap-3 rounded-xl px-3 py-2 cursor-pointer
                              transition-colors border
                              ${odabranoPredavanje === e
                                    ? 'bg-[#024c7d] border-[#024c7d] dark:bg-[#60c3ad] dark:border-[#60c3ad]'
                                    : preklapanje 
                                      ? 'bg-orange-50/50 dark:bg-orange-900/10 border-transparent hover:bg-orange-50 dark:hover:bg-orange-900/20' 
                                      : 'bg-white/60 dark:bg-gray-800/50 border-transparent hover:bg-white/70 dark:hover:bg-gray-700/60'}`}
                              >
                                <input
                                  type="checkbox"
                                  checked={odabranoPredavanje === e}
                                  onChange={() => {
                                    setOdabranoPredavanje(prev => prev === e ? null : e)
                                    setDodato(false)
                                  }}
                                  className="shrink-0"
                                />
                                <span className={`text-xs flex-1 ${odabranoPredavanje === e ? 'text-white dark:text-[#024c7d]' : 'text-gray-600 dark:text-gray-300'}`}>
                                  <span className="font-medium">{e.day}</span>
                                  {' '}{SLOT_LABEL[e.start]}, {sala(e.room)}
                                  {preklapanje && (
                                    <span className={`ml-2 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium leading-none 
                                      ${odabranoPredavanje === e ? 'bg-white/20 text-white dark:bg-[#024c7d]/20 dark:text-[#024c7d]' : 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400'}`}>
                                      Menja: {preklapanje.subject} [{preklapanje.type_short}]
                                    </span>
                                  )}
                                </span>
                              </label>
                            )
                          })}
                        </div>
                      </div>
                    )}

                    {terminiVezbi.length > 0 && (
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                          Vežbe (V)
                        </label>
                        <div ref={listaVRef} className="relative space-y-1 max-h-48 overflow-y-auto">
                          {terminiVezbi.map((e, i) => {
                            const preklapanje = vidljiviRaspored.find(r => r.day === e.day && r.start === e.start)
                            return (
                              <label
                                key={`v-${i}`}
                                data-sel={odabraneVezbe === e}
                                style={stagger(i, 30, 8, 60)}
                                className={`anim-up flex items-center gap-3 rounded-xl px-3 py-2 cursor-pointer
                              transition-colors border
                              ${odabraneVezbe === e
                                    ? 'bg-[#024c7d] border-[#024c7d] dark:bg-[#60c3ad] dark:border-[#60c3ad]'
                                    : preklapanje 
                                      ? 'bg-orange-50/50 dark:bg-orange-900/10 border-transparent hover:bg-orange-50 dark:hover:bg-orange-900/20' 
                                      : 'bg-white/60 dark:bg-gray-800/50 border-transparent hover:bg-white/70 dark:hover:bg-gray-700/60'}`}
                              >
                                <input
                                  type="checkbox"
                                  checked={odabraneVezbe === e}
                                  onChange={() => {
                                    setOdabraneVezbe(prev => prev === e ? null : e)
                                    setDodato(false)
                                  }}
                                  className="shrink-0"
                                />
                                <span className={`text-xs flex-1 ${odabraneVezbe === e ? 'text-white dark:text-[#024c7d]' : 'text-gray-600 dark:text-gray-300'}`}>
                                  <span className="font-medium">{e.day}</span>
                                  {' '}{SLOT_LABEL[e.start]}, {sala(e.room)}
                                  {preklapanje && (
                                    <span className={`ml-2 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium leading-none 
                                      ${odabraneVezbe === e ? 'bg-white/20 text-white dark:bg-[#024c7d]/20 dark:text-[#024c7d]' : 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400'}`}>
                                      Menja: {preklapanje.subject} [{preklapanje.type_short}]
                                    </span>
                                  )}
                                </span>
                              </label>
                            )
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* AI preporuka dugme. Sekundarno (svetla nijansa, ivica), da se ne
                    meša sa "Dodaj odabrane termine", koje je glavna akcija. */}
                {dostupniTermini.length > 0 && (
                  <button
                    onClick={getPreporuka}
                    disabled={preporuka?.pise}
                    className={`btn-lift inline-flex w-full items-center justify-center gap-1.5 rounded-xl border py-2 text-[13px] font-medium transition-colors
                      ${preporuka?.pise
                        ? 'border-transparent bg-white/60 text-gray-400 cursor-not-allowed dark:bg-gray-800/68 dark:text-gray-500'
                        : 'border-[#024c7d]/20 bg-[#024c7d]/[0.06] text-[#024c7d] hover:bg-[#024c7d]/10 dark:border-[#60c3ad]/30 dark:bg-[#60c3ad]/10 dark:text-[#60c3ad] dark:hover:bg-[#60c3ad]/15'}`}
                  >
                    <IconSparkle className="h-4 w-4" />
                    Predloži najbolje termine
                  </button>
                )}

                {/* Predlog i mala nedelja se rašire i skupe, da dugme ispod njih ne skoči. */}
                {dostupniTermini.length > 0 && (
                  <div>
                    <div>
                      {/* Preporuka: termini su već čekirani u listi, ovde samo šta i zašto. */}
                      <Expand open={!!preporuka} className="pb-4">
                        {preporuka && (
                          <div className={`p-4 ${OKVIR}`}>
                            <div className="space-y-1 text-sm font-medium text-gray-900 dark:text-gray-100">
                              {[preporuka.p, preporuka.v].filter((e): e is ScheduleEntry => !!e).map(e => (
                                <p key={`${e.type_short}-${e.day}-${e.start}`}>
                                  {e.type_short === 'P' ? 'Predavanje' : 'Vežbe'}: {e.day} {SLOT_LABEL[e.start] ?? `${e.start}-${e.end}`}
                                  <span className="font-normal text-gray-500 dark:text-gray-400">, {sala(e.room)}</span>
                                </p>
                              ))}
                            </div>
                            <div className="mt-2 border-t border-gray-100 pt-2 dark:border-gray-700">
                              {preporuka.pise ? (
                                <div className="space-y-1.5 py-0.5" aria-label="Piše se razlog">
                                  <div className="h-2.5 w-full rounded bg-gray-200/80 animate-pulse dark:bg-white/10" />
                                  <div className="h-2.5 w-2/3 rounded bg-gray-200/80 animate-pulse dark:bg-white/10" />
                                </div>
                              ) : (
                                <p className="anim-up text-xs text-gray-500 dark:text-gray-400">{preporuka.razlog}</p>
                              )}
                            </div>
                          </div>
                        )}
                      </Expand>

                      {/* Kako izabrani termini staju u raspored - i kad se bira ručno. */}
                      <Expand open={!!(odabranoPredavanje || odabraneVezbe)} className="pb-4">
                        <div className={`p-3 ${OKVIR}`}>
                          <MiniWeek
                            current={vidljiviRaspored}
                            picks={[odabranoPredavanje, odabraneVezbe].filter((e): e is ScheduleEntry => !!e)}
                          />
                        </div>
                      </Expand>
                    </div>

                    {/* Dodaj u raspored */}
                    {(trebaPredavanje || trebaVezbe) && (
                      <button
                        onClick={() => {
                          const group = session.group.get() ?? ''
                          const extra = byGroup.extra(group).get()
                          const zaDodavanje = [odabranoPredavanje, odabraneVezbe].filter(Boolean) as ScheduleEntry[]

                          for (const termin of zaDodavanje) {
                            const exists = extra.some(e =>
                              e.subject === termin.subject &&
                              e.day === termin.day &&
                              e.start === termin.start &&
                              e.type_short === termin.type_short &&
                              e.room === termin.room
                            )
                            // Uz termin se pamti godina, da bi pratio FON-ove izmene (lib/dodatiTermini).
                            if (!exists) {
                              extra.push({ ...termin, godina: godina ?? undefined })
                            }
                          }

                          byGroup.extra(group).set(extra)
                          setExtraTermini(extra)
                          void refreshTrenutniRaspored(extra)
                          setDodato(true)
                          setOdabranoPredavanje(null)
                          setOdabraneVezbe(null)
                        }}
                        disabled={!canAdd}
                        className={`btn-lift w-full rounded-xl py-2.5 text-sm font-medium ${dodato ? 'anim-bump' : ''}
                          ${dodato
                            ? 'bg-green-100 text-green-800 cursor-default dark:bg-green-950/50 dark:text-green-300'
                            : canAdd
                              ? 'bg-[#024c7d] text-white hover:bg-[#013d6a] dark:bg-[#60c3ad] dark:text-[#024c7d] dark:hover:bg-[#4db3a0]'
                              : 'bg-white/60 text-gray-400 cursor-not-allowed dark:bg-gray-800/68 dark:text-gray-500'}`}
                      >
                        {dodato ? '✓ Dodato u raspored' : 'Dodaj odabrane termine u raspored'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </RedSklopiv>

            {/* Redovi sa izmenama postoje samo dok u njima ima nečega. */}
            <AnimatePresence initial={false}>
              {extraTermini.length > 0 && (
                <SklopiviRed key="dodati">
                  <RedSklopiv ikona={IconPlusCircle} naslov="Dodati termini" broj={extraTermini.length} {...red('dodati')}>
                    <div className={STAVKE}>
                      <AnimatePresence initial={false}>
                        {extraTermini.map((e, i) => (
                          <SklopiviRed key={extraKeys[i]}>
                            <Stavka naslov={e.subject} opis={opisTermina(e)}>
                              <StavkaDugme
                                naziv="Ukloni"
                                label={`Ukloni termin: ${e.subject}, ${VRSTA[e.type_short]}`}
                                onClick={() => sacuvajDodate(extraTermini.filter((_, j) => j !== i))}
                                opasno
                              />
                            </Stavka>
                          </SklopiviRed>
                        ))}
                      </AnimatePresence>
                      {extraTermini.length > 1 && (
                        <div className="flex justify-end">
                          <StavkaDugme naziv="Ukloni sve" label="Ukloni sve dodate termine" onClick={() => sacuvajDodate([])} opasno />
                        </div>
                      )}
                    </div>
                  </RedSklopiv>
                </SklopiviRed>
              )}
              {hiddenTermini.length > 0 && (
                <SklopiviRed key="skriveni">
                  <RedSklopiv ikona={IconHidden} naslov="Skriveni termini" broj={hiddenTermini.length} {...red('skriveni')}>
                    <div className={STAVKE}>
                      <AnimatePresence initial={false}>
                        {hiddenTermini.map((e, i) => (
                          <SklopiviRed key={hiddenKeys[i]}>
                            <Stavka naslov={e.subject} opis={opisTermina(e)}>
                              <StavkaDugme naziv="Vrati" label={`Vrati termin: ${e.subject}, ${VRSTA[e.type_short]}`} onClick={() => vratiTermin(i)} />
                            </Stavka>
                          </SklopiviRed>
                        ))}
                      </AnimatePresence>
                    </div>
                  </RedSklopiv>
                </SklopiviRed>
              )}
              {pomereni.length > 0 && (
                <SklopiviRed key="pomereni">
                  <RedSklopiv ikona={IconPomeri} naslov="Pomereni termini" broj={pomereni.length} {...red('pomereni')}>
                    <div className={STAVKE}>
                      <AnimatePresence initial={false}>
                        {pomereni.map((p, i) => (
                          <SklopiviRed key={entryKey(p.od)}>
                            <Stavka
                              naslov={p.od.subject}
                              opis={`${DAY_SHORT[p.od.day]} ${p.od.start} → ${DAY_SHORT[p.day]} ${p.start}, ${VRSTA[p.od.type_short]}, ${sala(p.room)}`}
                            >
                              <StavkaDugme naziv="Vrati" label={`Vrati na staro vreme: ${p.od.subject}, ${VRSTA[p.od.type_short]}`} onClick={() => vratiPomeren(i)} />
                            </Stavka>
                          </SklopiviRed>
                        ))}
                      </AnimatePresence>
                    </div>
                  </RedSklopiv>
                </SklopiviRed>
              )}
            </AnimatePresence>
          </Sekcija>
        )}

        <Sekcija naslov="Rokovi" style={stagger(2, 50)} className="anim-up">
          <Red ikona={IconCalendarPlus} naslov="Dodaj svoj događaj" onClick={() => otvoriDogadjaj({ mode: 'add' })} />
          <AnimatePresence initial={false}>
            {predstojeci.length > 0 && (
              <SklopiviRed key="dogadjaji">
                <RedSklopiv ikona={IconPlusCircle} naslov="Dodati događaji" broj={predstojeci.length} {...red('dogadjaji')}>
                  <div className={STAVKE}>
                    <AnimatePresence initial={false}>
                      {predstojeci.map(e => (
                        <SklopiviRed key={e.id}>
                          <Stavka naslov={e.subject} opis={opisRoka(e)}>
                            <StavkaDugme naziv="Izmeni" label={`Izmeni događaj: ${e.subject}`} onClick={() => otvoriDogadjaj({ mode: 'edit', entry: e })} />
                          </Stavka>
                        </SklopiviRed>
                      ))}
                    </AnimatePresence>
                  </div>
                </RedSklopiv>
              </SklopiviRed>
            )}
            {skriveniRokovi.length > 0 && (
              <SklopiviRed key="skriveni">
                <RedSklopiv ikona={IconHidden} naslov="Skriveni termini" broj={skriveniRokovi.length} {...red('skriveniRokovi')}>
                  <div className={STAVKE}>
                    <AnimatePresence initial={false}>
                      {[...skriveniRokovi].sort(poDatumu).map(e => (
                        <SklopiviRed key={rokEntryKey(e)}>
                          <Stavka naslov={e.subject} opis={opisRoka(e)}>
                            <StavkaDugme naziv="Vrati" label={`Vrati termin: ${e.subject}, ${formatDateSr(e.date)}`} onClick={() => vratiRok(e)} />
                          </Stavka>
                        </SklopiviRed>
                      ))}
                    </AnimatePresence>
                  </div>
                </RedSklopiv>
              </SklopiviRed>
            )}
          </AnimatePresence>
        </Sekcija>

        <Sekcija naslov="Aplikacija" style={stagger(3, 50)} className="anim-up">
          <NotificationBell red />
          {/* Tema: ovo je jedino mesto (zaglavlja ostalih tabova je nemaju). */}
          <RedSaKontrolom ikona={TEME.find(([t]) => t === tema)?.[2] ?? IconAuto} naslov="Tema">
            <div className="inline-flex rounded-full bg-gray-200/60 p-0.5 dark:bg-white/10">
              {TEME.map(([t, naziv, Icon]) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => postaviTemu(t)}
                  aria-label={naziv}
                  aria-pressed={tema === t}
                  className={`no-hover-lift relative flex h-8 w-8 items-center justify-center rounded-full transition-colors
                    ${tema === t
                      ? 'text-gray-900 dark:text-white'
                      : 'text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300'}`}
                >
                  {/* Podloga klizi do izabrane teme, kao u ostalim prekidačima. */}
                  {tema === t && (
                    <motion.span
                      layoutId="tema-podloga"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      className="absolute inset-0 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.12)] dark:bg-gray-600"
                    />
                  )}
                  <Icon className="relative h-4 w-4" />
                </button>
              ))}
            </div>
          </RedSaKontrolom>
        </Sekcija>
      </div>

      <PomeriTermin
        termin={pomeranje}
        pomereni={pomereni}
        raspored={mojiTermini}
        onSave={sacuvajPomeranje}
        onClose={() => setPomeranje(null)}
      />

      <DogadjajForma
        cilj={dogadjajCilj}
        predmeti={predmetiZaDogadjaj}
        onSave={e => sacuvajDogadjaje(dogadjaji.some(d => d.id === e.id) ? dogadjaji.map(d => (d.id === e.id ? e : d)) : [...dogadjaji, e])}
        onDelete={id => sacuvajDogadjaje(dogadjaji.filter(d => d.id !== id))}
        onClose={() => setDogadjajCilj(null)}
      />
    </main>
  )
}
