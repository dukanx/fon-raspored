// Sve ikonice aplikacije na jednom mestu; ista ikonica svuda znači isto.
// Mreža 24×24, obris 1.75, zaobljeni krajevi.
//
// Oko, wifi, sijalica, šolja i ikonice teme su iz skupa Lucide (lucide.dev,
// licenca ISC, v. Ikone.LICENSE.txt), prepisane da ne bi trebao nov paket.

export type IconProps = React.SVGProps<SVGSVGElement>

const baseIcon = (props: IconProps) => ({
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  ...props,
})

/* ---------- Radnje ---------- */

// Precrtano oko: sakrij termin i skriveni termini. Samo ovo znači "sakrij";
// X (IconClose) samo zatvara.
export const IconHidden = (p: IconProps) => (
  <svg {...baseIcon(p)}>
    <path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.8 10.8 0 0 1-1.444 2.49" />
    <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
    <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" />
    <path d="m2 2 20 20" />
  </svg>
)

export const IconClose = (p: IconProps) => (
  <svg {...baseIcon(p)}><path d="M18 6 6 18M6 6l12 12" /></svg>
)

export const IconCheck = (p: IconProps) => (
  <svg {...baseIcon(p)}><path d="m5 12 5 5 9-10" /></svg>
)

export const IconPlus = (p: IconProps) => (
  <svg {...baseIcon(p)}><path d="M12 5v14M5 12h14" /></svg>
)

export const IconPlusCircle = (p: IconProps) => (
  <svg {...baseIcon(p)}><circle cx="12" cy="12" r="9" /><path d="M12 8v8M8 12h8" /></svg>
)

// Dve strelice: pomeren termin (Pomeri termin, Pomereni termini). Olovka je Izmena.
export const IconPomeri = (p: IconProps) => (
  <svg {...baseIcon(p)}><path d="M8 3 4 7l4 4" /><path d="M4 7h16" /><path d="m16 21 4-4-4-4" /><path d="M20 17H4" /></svg>
)

// Fioka sa strelicom: izvoz (slika, kalendar) i instalacija aplikacije.
export const IconIzvoz = (p: IconProps) => (
  <svg {...baseIcon(p)}><path d="M12 3v12M7.5 10.5 12 15l4.5-4.5" /><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" /></svg>
)

export const IconShare = (p: IconProps) => (
  <svg {...baseIcon(p)}><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" /></svg>
)

export const IconFilter = (p: IconProps) => (
  <svg {...baseIcon(p)}><path d="M4 7h16M7 12h10M10 17h4" /></svg>
)

export const IconSearch = (p: IconProps) => (
  <svg {...baseIcon(p)}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
)

export const IconSparkle = (p: IconProps) => (
  <svg {...baseIcon(p)}>
    <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" />
  </svg>
)

/* ---------- Kretanje ---------- */

export const IconBack = (p: IconProps) => (
  <svg {...baseIcon(p)}><path d="M19 12H5" /><path d="m12 19-7-7 7-7" /></svg>
)

export const IconForward = (p: IconProps) => (
  <svg {...baseIcon(p)}><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></svg>
)

export const IconChevronDown = (p: IconProps) => (
  <svg {...baseIcon(p)}><path d="m6 9 6 6 6-6" /></svg>
)

// Link koji otvara drugi sajt.
export const IconExternal = (p: IconProps) => (
  <svg {...baseIcon(p)}><path d="M15 3h6v6" /><path d="M10 14 21 3" /><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /></svg>
)

/* ---------- Kalendar i prikazi ---------- */

export const IconCalendar = (p: IconProps) => (
  <svg {...baseIcon(p)}><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></svg>
)

export const IconCalendarPlus = (p: IconProps) => (
  <svg {...baseIcon(p)}><rect x="3" y="4" width="18" height="17" rx="2.5" /><path d="M8 2.5v3M16 2.5v3M3 9.5h18M12 13v5M9.5 15.5h5" /></svg>
)

// Kalendar sa strelicom nadole: izvoz u kalendar telefona (.ics).
export const IconCalendarExport = (p: IconProps) => (
  <svg {...baseIcon(p)}><path d="M21 11V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h6" /><path d="M16 2v4M8 2v4M3 10h18" /><path d="M17 14v6M14.5 17.5 17 20l2.5-2.5" /></svg>
)

// Kalendar sa satom: raspored se čeka.
export const IconCalendarClock = (p: IconProps) => (
  <svg {...baseIcon(p)}><rect x="3" y="5" width="18" height="16" rx="2.5" /><path d="M3 10h18M8 3v4M16 3v4" /><path d="M12 13.5V16l1.5 1" /></svg>
)

// Tabovi aplikacije (donji meni na telefonu, prekidač na računaru).
export const IconSchedule = (p: IconProps) => (
  <svg {...baseIcon(p)}><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M3 9h18M8 2v4M16 2v4M7.5 13h4M7.5 17h7" /></svg>
)
export const IconExam = (p: IconProps) => (
  <svg {...baseIcon(p)}><path d="M22 10 12 5 2 10l10 5 10-5Z" /><path d="M6 12v5c0 1 2.7 2.5 6 2.5s6-1.5 6-2.5v-5" /></svg>
)
export const IconEdit = (p: IconProps) => (
  <svg {...baseIcon(p)}><path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
)

export const IconWeek = (p: IconProps) => (
  <svg {...baseIcon(p)}><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9h18M9 9v11M15 9v11" /></svg>
)

export const IconList = (p: IconProps) => (
  <svg {...baseIcon(p)}><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" /></svg>
)

/* ---------- Pojmovi ---------- */

export const IconClock = (p: IconProps) => (
  <svg {...baseIcon(p)}><circle cx="12" cy="12" r="9" /><path d="M12 7.5V12l3 2" /></svg>
)

// Zvonce: notifikacije i prijava ispita. Popunjeno = uključene su.
const ZVONO = 'M6 9a6 6 0 0 1 12 0v.75a8.97 8.97 0 0 0 2.31 6.02c.3.33.06.86-.38.98A23.85 23.85 0 0 1 12 18a23.85 23.85 0 0 1-7.93-1.25c-.44-.12-.68-.65-.38-.98A8.97 8.97 0 0 0 6 9.75Z'
export const IconBell = (p: IconProps) => (
  <svg {...baseIcon(p)}><path d={ZVONO} /><path d="M9.5 20a2.5 2.5 0 0 0 5 0" /></svg>
)
export const IconBellFilled = (p: IconProps) => (
  <svg {...baseIcon(p)}><path d={ZVONO} fill="currentColor" stroke="none" /><path d="M9.5 20a2.5 2.5 0 0 0 5 0" /></svg>
)

// Krug sa i: obaveštenje (izmena rasporeda i rokova, savet u turi).
export const IconInfo = (p: IconProps) => (
  <svg {...baseIcon(p)}><circle cx="12" cy="12" r="9" /><path d="M12 8h.01M11 11h1v5h1" /></svg>
)

export const IconBulb = (p: IconProps) => (
  <svg {...baseIcon(p)}>
    <path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" />
    <path d="M9 18h6M10 22h4" />
  </svg>
)

// Precrtan wifi: rad bez interneta.
export const IconOffline = (p: IconProps) => (
  <svg {...baseIcon(p)}>
    <path d="M12 20h.01" />
    <path d="M8.5 16.429a5 5 0 0 1 7 0" />
    <path d="M5 12.859a10 10 0 0 1 5.17-2.69" /><path d="M19 12.859a10 10 0 0 0-2.007-1.523" />
    <path d="M2 8.82a15 15 0 0 1 4.177-2.643" /><path d="M22 8.82a15 15 0 0 0-11.288-3.764" />
    <path d="m2 2 20 20" />
  </svg>
)

export const IconLayers = (p: IconProps) => (
  <svg {...baseIcon(p)}><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 13 9 5 9-5" /></svg>
)

export const IconBook = (p: IconProps) => (
  <svg {...baseIcon(p)}><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z" /><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" /></svg>
)

export const IconGrupa = (p: IconProps) => (
  <svg {...baseIcon(p)}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg>
)

export const IconImage = (p: IconProps) => (
  <svg {...baseIcon(p)}><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-4.5-4.5L5 21" /></svg>
)

export const IconFeedback = (p: IconProps) => (
  <svg {...baseIcon(p)}>
    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5Z" />
    <path d="M12 8v4" strokeWidth="2" />
    <path d="M12 15.2h.01" strokeWidth="2.4" />
  </svg>
)

export const IconMail = (p: IconProps) => (
  <svg {...baseIcon(p)}><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m4 7 8 6 8-6" /></svg>
)

export const IconCoffee = (p: IconProps) => (
  <svg {...baseIcon(p)}>
    <path d="M6 2v2M10 2v2M14 2v2" />
    <path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1" />
  </svg>
)

// Znak za „Podeli“ kakav je na iPhone-u, da ga student prepozna u Safariju.
export const IconPodeliIPhone = (p: IconProps) => (
  <svg {...baseIcon(p)}><path d="M12 14.5V2.5M8.5 6 12 2.5 15.5 6" /><path d="M8.5 9.5H7a2 2 0 0 0-2 2V19a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7.5a2 2 0 0 0-2-2h-1.5" /></svg>
)

// Zaobljeni kvadrat sa plusom - iOS "Dodaj na početni ekran".
export const IconAddToHome = (p: IconProps) => (
  <svg {...baseIcon(p)}><rect x="3" y="3" width="18" height="18" rx="5" /><path d="M12 8v8M8 12h8" /></svg>
)

/* ---------- Tema ---------- */

// Pola kruga = prati telefon, kao "Automatski" u iOS podešavanjima.
export const IconAuto = (p: IconProps) => (
  <svg {...baseIcon(p)}><circle cx="12" cy="12" r="9" /><path d="M12 17a5 5 0 0 0 0-10z" fill="currentColor" /></svg>
)
export const IconSun = (p: IconProps) => (
  <svg {...baseIcon(p)}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" /></svg>
)
export const IconMoon = (p: IconProps) => (
  <svg {...baseIcon(p)}><path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401" /></svg>
)
