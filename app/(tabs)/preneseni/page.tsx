'use client'

import { useState, useEffect, useRef, useSyncExternalStore } from 'react'
import { useRouter } from 'next/navigation'
import type { SemesterData, ScheduleEntry, DodatTermin } from '@/lib/types'
import { getScheduleForGroup, fetchYearBothSemesters, entryKey, mergeSameSlot, DAYS, DAY_SHORT, SLOT_LABEL } from '@/lib/schedule'
import { primeniPomerene, nepomereni, novTermin, pomeri, type NovoMesto, type PomerenTermin } from '@/lib/pomereniTermini'
import { session, saved, byGroup } from '@/lib/storage'
import { postaviTemu, useTema, type Tema } from '@/lib/theme'
import FeedbackButton from '@/components/FeedbackButton'
import { TabPrekidac } from '@/components/Navigacija'
import { IconHidden, IconClock, IconPomeri } from '@/components/Ikone'
import OfflineNotice from '@/components/OfflineNotice'
import Expand from '@/components/Expand'
import SklopiviRed from '@/components/SklopiviRed'
import MiniWeek from '@/components/MiniWeek'
import PomeriTermin from '@/components/PomeriTermin'
import { najboljiPar, razlogPoSablonu, type Par } from '@/lib/predlog'
import { AnimatePresence, motion } from 'motion/react'
import { stagger } from '@/lib/stagger'
import { useEkran } from '@/lib/statistikaEkrana'

const GLASS = 'liquid-glass'

type IconProps = React.SVGProps<SVGSVGElement>
const baseIcon = (props: IconProps) => ({
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  ...props,
})
// Pola kruga = prati telefon, kao "Automatski" u iOS podešavanjima.
const IconAuto = (p: IconProps) => (
  <svg {...baseIcon(p)}><circle cx="12" cy="12" r="8" /><path d="M12 4a8 8 0 0 1 0 16Z" fill="currentColor" /></svg>
)
const IconSun = (p: IconProps) => (
  <svg {...baseIcon(p)}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
)
const IconMoon = (p: IconProps) => (
  <svg {...baseIcon(p)}><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" /></svg>
)

const TEME = [
  ['auto', 'Automatski, kao telefon', IconAuto],
  ['light', 'Svetla tema', IconSun],
  ['dark', 'Tamna tema', IconMoon],
] as const satisfies readonly (readonly [Tema, string, (p: IconProps) => React.JSX.Element])[]
const IconBook = (p: IconProps) => (
  <svg {...baseIcon(p)}><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z" /><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" /></svg>
)
const IconGrupa = (p: IconProps) => (
  <svg {...baseIcon(p)}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg>
)
const IconCalendarPlus = (p: IconProps) => (
  <svg {...baseIcon(p)}><rect x="3" y="4" width="18" height="17" rx="2.5" /><path d="M8 2.5v3M16 2.5v3M3 9.5h18M12 13v5M9.5 15.5h5" /></svg>
)
// Ikonica levo od reda: tanka, u boji aplikacije, bez podloge.
const RED_IKONA = 'h-[18px] w-[18px] shrink-0 text-[#024c7d] dark:text-[#60c3ad]'

// Grupa redova kao u iOS listama: mali naslov sa brojem, pa jedan stakleni
// okvir u kome su redovi odvojeni tankom crtom.
const GRUPA_NASLOV = 'mb-1.5 flex items-center gap-1.5 px-1 text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400'
const GRUPA_IKONA = 'h-4 w-4 shrink-0'
const GRUPA_OKVIR = 'divide-y divide-[#024c7d]/10 overflow-hidden rounded-2xl border border-[#024c7d]/10 bg-white/45 dark:divide-white/10 dark:border-white/15 dark:bg-gray-900/35'
const GRUPA_RED = 'flex items-center gap-3 px-3 py-2.5'

// "Sala 09", ali "Amfiteatar 5" (ne "Sala Amfiteatar 5").
const sala = (room: string) => (/^\d/.test(room) ? `Sala ${room}` : room)
const IconChevronDown = (p: IconProps) => (
  <svg {...baseIcon(p)}><path d="m6 9 6 6 6-6" /></svg>
)
const IconForward = (p: IconProps) => (
  <svg {...baseIcon(p)}><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></svg>
)
const IconPlusCircle = (p: IconProps) => (
  <svg {...baseIcon(p)}><circle cx="12" cy="12" r="9" /><path d="M12 8v8M8 12h8" /></svg>
)
const IconPlus = (p: IconProps) => (
  <svg {...baseIcon(p)}><path d="M12 5v14M5 12h14" /></svg>
)
const IconSparkle = (p: IconProps) => (
  <svg {...baseIcon(p)}>
    <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" />
  </svg>
)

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
  const [terminiOpen, setTerminiOpen] = useState(false)
  const [pomeranje, setPomeranje] = useState<ScheduleEntry | null>(null)
  const [prevSubjects, setPrevSubjects] = useState<{ year: number; subject: string }[]>([])
  const [predmetSearch, setPredmetSearch] = useState('')
  const [manualOpen, setManualOpen] = useState(false)
  const [loadError, setLoadError] = useState(false)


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
  }

  function vratiPomeren(index: number) {
    const group = session.group.get() ?? ''
    const p = pomereni[index]
    const novi = pomereni.filter((_, i) => i !== index)
    setPomereni(novi)
    if (novi.length === 0) byGroup.pomereni(group).remove()
    else byGroup.pomereni(group).set(novi)
    setTrenutniRaspored(r => r.map(e => (entryKey(e) === entryKey(novTermin(p)) ? p.od : e)))
  }

  function sacuvajPomeranje(e: ScheduleEntry, novo: NovoMesto) {
    const next = pomeri(pomereni, e, novo)
    setPomereni(next)
    byGroup.pomereni(session.group.get() ?? '').set(next)
    setPomeranje(null)
    void refreshTrenutniRaspored(extraTermini)
  }

  function obrisiTermin(index: number) {
    const group = session.group.get() ?? ''
    const novi = extraTermini.filter((_, i) => i !== index)
    setExtraTermini(novi)
    if (novi.length === 0) byGroup.extra(group).remove()
    else byGroup.extra(group).set(novi)
    void refreshTrenutniRaspored(novi)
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
    if (autoSelect) setManualOpen(false)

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

  function toggleManualOpen() {
    setManualOpen(open => {
      if (open) clearSelectedSubject()
      return !open
    })
  }

  function handlePrevSubjectClick(item: { year: number; subject: string }) {
    if (godina === item.year && odabraniPredmet === item.subject) {
      clearSelectedSubject()
      return
    }
    setManualOpen(false)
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


  return (
    <main className="min-h-screen pb-32 sm:pb-0">
      <header className="mx-auto max-w-6xl px-3 pt-3 sm:px-6 sm:pt-8">
        <div className="flex items-start justify-between gap-3 sm:grid sm:grid-cols-[1fr_auto_1fr]">
          <h1 className="min-w-0 text-xl font-semibold tracking-tight text-gray-900 dark:text-gray-100">
            Izmena rasporeda
          </h1>

          <TabPrekidac />

          <div className="flex shrink-0 items-center gap-2 sm:justify-self-end">
            {/* Tema: ovo je jedino mesto (zaglavlja ostalih tabova je nemaju). */}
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
            <FeedbackButton />
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-lg px-3 pt-6 pb-3 sm:px-4 sm:pt-8">

        {loadError && <OfflineNotice />}

        <div className={`space-y-5 rounded-[1.75rem] p-6 ring-1 ring-[#024c7d]/15 dark:ring-white/15 shadow-[0_18px_60px_rgba(2,76,125,0.10)] dark:shadow-[0_18px_60px_rgba(0,0,0,0.35)] ${GLASS} ${loadError ? 'hidden' : ''}`}>

          {/* Grupa i Moji predmeti, kao vrh iOS podešavanja. Grupa vodi na
              podatke sa početne (godina, smer, prezime), već popunjene. */}
          <div style={stagger(0, 50)} className={`anim-up ${GRUPA_OKVIR}`}>
            {[
              { ikona: IconGrupa, naslov: mojaGrupa ? `Grupa ${mojaGrupa}` : 'Grupa', opis: [mojaGodina && `${mojaGodina}. godina`, mojSmer].filter(Boolean).join(' · '), href: '/?edit=1' },
              { ikona: IconBook, naslov: 'Moji predmeti', opis: '', href: '/izborni?od=izmena' },
            ].map(({ ikona: Ikona, naslov, opis, href }) => (
              <button
                key={href}
                type="button"
                onClick={() => router.push(href)}
                className="no-hover-lift flex w-full items-center justify-between gap-3 p-3 text-left font-normal"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Ikona className={RED_IKONA} />
                  <div className="min-w-0">
                    <p className="text-sm font-normal text-gray-700 dark:text-gray-200">{naslov}</p>
                    {opis && <p className="truncate text-xs text-gray-500 dark:text-gray-400">{opis}</p>}
                  </div>
                </div>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#024c7d]/10 text-[#024c7d] dark:bg-[#60c3ad]/10 dark:text-[#60c3ad]">
                  <IconForward className="h-4 w-4" />
                </span>
              </button>
            ))}

            {/* Moji termini: pomeranje (isti popup kao na Rasporedu) i skrivanje. */}
            <div>
              <button
                type="button"
                onClick={() => setTerminiOpen(open => !open)}
                className="no-hover-lift flex w-full items-center justify-between gap-3 p-3 text-left font-normal"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <IconClock className={RED_IKONA} />
                  <p className="text-sm font-normal text-gray-700 dark:text-gray-200">Moji termini</p>
                </div>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#024c7d]/10 text-[#024c7d] dark:bg-[#60c3ad]/10 dark:text-[#60c3ad]">
                  <IconChevronDown className={`h-4 w-4 transition-transform duration-300 ${terminiOpen ? 'rotate-180' : ''}`} />
                </span>
              </button>

              <Expand open={terminiOpen && mojiTermini.length > 0}>
                <div className="mx-3 max-h-64 divide-y divide-[#024c7d]/10 overflow-y-auto border-t border-[#024c7d]/10 dark:divide-white/10 dark:border-white/10">
                  <AnimatePresence initial={false}>
                    {mojiTermini.map(e => (
                      <SklopiviRed key={entryKey(e)}>
                        <div className="flex items-center gap-1 py-1.5">
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-gray-900 dark:text-gray-100">{e.subject}</p>
                            <p className="truncate text-xs text-gray-400 dark:text-gray-500">
                              {DAY_SHORT[e.day]} {e.start} · {e.type_short} · {sala(e.room)}{pomereniKeys.has(entryKey(e)) && ' · pomeren'}
                            </p>
                          </div>
                          <button
                            onClick={() => setPomeranje(e)}
                            aria-label={`Pomeri termin: ${e.subject}, ${e.type_short}`}
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600 dark:text-gray-500 dark:hover:bg-gray-800 dark:hover:text-gray-300"
                          >
                            <IconPomeri className="h-[18px] w-[18px]" />
                          </button>
                          <button
                            onClick={() => sakrijTermin(e)}
                            aria-label={`Sakrij termin: ${e.subject}, ${e.type_short}`}
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600 dark:text-gray-500 dark:hover:bg-gray-800 dark:hover:text-gray-300"
                          >
                            <IconHidden className="h-[18px] w-[18px]" />
                          </button>
                        </div>
                      </SklopiviRed>
                    ))}
                  </AnimatePresence>
                </div>
              </Expand>
            </div>
          </div>

          {/* Dodati termini */}
          <Expand open={extraTermini.length > 0}>
            <div style={stagger(1, 50)} className="anim-up">
              <p className={GRUPA_NASLOV}><IconPlusCircle className={GRUPA_IKONA} />Dodati termini · {extraTermini.length}</p>
              <div className={GRUPA_OKVIR}>
                <AnimatePresence initial={false}>
                  {extraTermini.map((e, i) => (
                    <SklopiviRed key={extraKeys[i]}>
                      <div className={GRUPA_RED}>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
                            {e.subject}
                          </p>
                          <p className="text-xs text-gray-400 dark:text-gray-500">
                            {e.day} · {e.start}-{e.end} · {e.type_short} · {sala(e.room)}
                          </p>
                        </div>
                        <button
                          onClick={() => obrisiTermin(i)}
                          className="shrink-0 text-xs font-medium text-red-500 transition-colors hover:text-red-600 dark:text-red-400"
                        >
                          Ukloni
                        </button>
                      </div>
                    </SklopiviRed>
                  ))}
                </AnimatePresence>
              </div>
              <div className="mt-1.5 px-1 text-right">
                <button
                  onClick={() => {
                    setExtraTermini([])
                    byGroup.extra(session.group.get() ?? '').remove()
                    void refreshTrenutniRaspored([])
                  }}
                  className="text-xs text-gray-400 transition-colors hover:text-red-500 dark:text-gray-500"
                >
                  Ukloni sve
                </button>
              </div>
            </div>
          </Expand>

          {/* Skriveni termini */}
          <Expand open={hiddenTermini.length > 0}>
            <div style={stagger(2, 50)} className="anim-up">
              <p className={GRUPA_NASLOV}><IconHidden className={GRUPA_IKONA} />Skriveni termini · {hiddenTermini.length}</p>
              <div className={GRUPA_OKVIR}>
                <AnimatePresence initial={false}>
                  {hiddenTermini.map((e, i) => (
                    <SklopiviRed key={hiddenKeys[i]}>
                      <div className={GRUPA_RED}>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
                            {e.subject}
                          </p>
                          <p className="text-xs text-gray-400 dark:text-gray-500">
                            {e.day} · {e.start}-{e.end} · {e.type_short} · {sala(e.room)}
                          </p>
                        </div>
                        <button
                          onClick={() => vratiTermin(i)}
                          className="shrink-0 text-xs font-medium text-[#024c7d] transition-colors hover:text-[#013d6a] dark:text-[#60c3ad]"
                        >
                          Vrati
                        </button>
                      </div>
                    </SklopiviRed>
                  ))}
                </AnimatePresence>
              </div>
            </div>
          </Expand>

          {/* Pomereni termini */}
          <Expand open={pomereni.length > 0}>
            <div style={stagger(2, 50)} className="anim-up">
              <p className={GRUPA_NASLOV}><IconPomeri className={GRUPA_IKONA} />Pomereni termini · {pomereni.length}</p>
              <div className={GRUPA_OKVIR}>
                <AnimatePresence initial={false}>
                  {pomereni.map((p, i) => (
                    <SklopiviRed key={entryKey(p.od)}>
                      <div className={GRUPA_RED}>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
                            {p.od.subject}
                          </p>
                          <p className="text-xs text-gray-400 dark:text-gray-500">
                            {p.od.type_short} · {DAY_SHORT[p.od.day]} {p.od.start} → {DAY_SHORT[p.day]} {p.start} · {sala(p.room)}
                          </p>
                        </div>
                        <button
                          onClick={() => vratiPomeren(i)}
                          className="shrink-0 text-xs font-medium text-[#024c7d] transition-colors hover:text-[#013d6a] dark:text-[#60c3ad]"
                        >
                          Vrati
                        </button>
                      </div>
                    </SklopiviRed>
                  ))}
                </AnimatePresence>
              </div>
            </div>
          </Expand>

          {/* Prethodno odabrani predmeti iz podešavanja */}
          {prevSubjects.length > 0 && (
            <div style={stagger(3, 50)} className="anim-up">
              <p className={GRUPA_NASLOV}>Preneseni predmeti</p>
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

          <div style={stagger(4, 50)} className="anim-up rounded-2xl border border-[#024c7d]/10 bg-white/45 p-3 dark:border-white/15 dark:bg-gray-900/35">
            <button
              type="button"
              onClick={toggleManualOpen}
              className="no-hover-lift flex w-full items-center justify-between gap-3 text-left font-normal"
            >
              <div className="flex items-center gap-3">
                <IconCalendarPlus className={RED_IKONA} />
                <p className="text-sm font-normal text-gray-700 dark:text-gray-200">
                  Dodaj ili promeni termin
                </p>
              </div>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#024c7d]/10 text-[#024c7d] dark:bg-[#60c3ad]/10 dark:text-[#60c3ad]">
                <IconChevronDown className={`h-4 w-4 transition-transform duration-300 ${manualOpen ? 'rotate-180' : ''}`} />
              </span>
            </button>

            <Expand open={manualOpen}>
              <div className="mt-4 space-y-4 border-t border-[#024c7d]/10 pt-4 dark:border-white/10">
                {/* Godina prenesenog predmeta */}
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
          </div>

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
                            {' '}{SLOT_LABEL[e.start]} [{e.type_short}] · {sala(e.room)}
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
                            {' '}{SLOT_LABEL[e.start]} [{e.type_short}] · {sala(e.room)}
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

          {/* Predlog i mala nedelja se rašire i skupe, da dugme ispod njih ne skoči.
              -mx-6/px-6: isecanje dok se šire ide do ivica kartice, pa ne dira senku. */}
          {dostupniTermini.length > 0 && (
            <div>
              <div className="-mx-6">
                {/* Preporuka: termini su već čekirani u listi, ovde samo šta i zašto. */}
                <Expand open={!!preporuka} className="px-6 pb-5">
                  {preporuka && (
                    <div className={`rounded-xl p-4 ${GLASS}`}>
                      <div className="space-y-1 text-sm font-medium text-gray-900 dark:text-gray-100">
                        {[preporuka.p, preporuka.v].filter((e): e is ScheduleEntry => !!e).map(e => (
                          <p key={`${e.type_short}-${e.day}-${e.start}`}>
                            {e.type_short === 'P' ? 'Predavanje' : 'Vežbe'}: {e.day} {SLOT_LABEL[e.start] ?? `${e.start}-${e.end}`}
                            <span className="font-normal text-gray-500 dark:text-gray-400"> · {sala(e.room)}</span>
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
                <Expand open={!!(odabranoPredavanje || odabraneVezbe)} className="px-6 pb-5">
                  <div className={`rounded-xl p-3 ${GLASS}`}>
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
      </div>

      <PomeriTermin
        termin={pomeranje}
        pomereni={pomereni}
        raspored={mojiTermini}
        onSave={sacuvajPomeranje}
        onClose={() => setPomeranje(null)}
      />
    </main>
  )
}
