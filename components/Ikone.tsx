// Sve ikonice aplikacije na jednom mestu; ista ikonica svuda znači isto.
//
// Oblici su iz skupa Lucide (lucide.dev, licenca ISC, v. Ikone.LICENSE.txt),
// prepisani ovde da ne bi trebao nov paket. Obris je 1.75 umesto Lucide-ovih 2,
// da se slaže sa fontom. Kad zatreba nova ikonica, uzmi je odatle, a ne crtaj
// ručno: mreža 24×24, razmaci i zaobljenja su isti za ceo skup.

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
  <svg {...baseIcon(p)}><path d="M20 6 9 17l-5-5" /></svg>
)

export const IconPlus = (p: IconProps) => (
  <svg {...baseIcon(p)}><path d="M5 12h14M12 5v14" /></svg>
)

export const IconPlusCircle = (p: IconProps) => (
  <svg {...baseIcon(p)}><circle cx="12" cy="12" r="10" /><path d="M8 12h8M12 8v8" /></svg>
)

// Dve strelice: pomeren termin (Pomeri termin, Pomereni termini). Olovka je Izmena.
export const IconPomeri = (p: IconProps) => (
  <svg {...baseIcon(p)}><path d="M8 3 4 7l4 4" /><path d="M4 7h16" /><path d="m16 21 4-4-4-4" /><path d="M20 17H4" /></svg>
)

// Fioka sa strelicom: izvoz (slika, kalendar) i instalacija aplikacije.
export const IconIzvoz = (p: IconProps) => (
  <svg {...baseIcon(p)}><path d="M12 15V3" /><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m7 10 5 5 5-5" /></svg>
)

export const IconShare = (p: IconProps) => (
  <svg {...baseIcon(p)}><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.59 13.51 6.83 3.98M15.41 6.51l-6.82 3.98" /></svg>
)

export const IconFilter = (p: IconProps) => (
  <svg {...baseIcon(p)}><path d="M4 7h16M7 12h10M10 17h4" /></svg>
)

export const IconSearch = (p: IconProps) => (
  <svg {...baseIcon(p)}><path d="m21 21-4.34-4.34" /><circle cx="11" cy="11" r="8" /></svg>
)

export const IconSparkle = (p: IconProps) => (
  <svg {...baseIcon(p)}>
    <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" />
  </svg>
)

/* ---------- Kretanje ---------- */

export const IconBack = (p: IconProps) => (
  <svg {...baseIcon(p)}><path d="m12 19-7-7 7-7" /><path d="M19 12H5" /></svg>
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

// Svi kalendari imaju isti okvir, a razlikuju se po onome što je u njemu.
export const IconCalendar = (p: IconProps) => (
  <svg {...baseIcon(p)}><path d="M8 2v3M16 2v3" /><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 9h18" /></svg>
)

export const IconCalendarPlus = (p: IconProps) => (
  <svg {...baseIcon(p)}><path d="M8 2v3M16 2v3" /><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 9h18M10 15h4M12 13v4" /></svg>
)

// Kalendar sa strelicom nadole: izvoz u kalendar telefona (.ics).
export const IconCalendarExport = (p: IconProps) => (
  <svg {...baseIcon(p)}>
    <path d="m15 18 3 3v-6" /><path d="m18 21 3-3" />
    <path d="M21 12.343V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h7.37" />
    <path d="M3 9h18M8 2v3M16 2v3" />
  </svg>
)

// Kalendar sa satom: raspored se čeka.
export const IconCalendarClock = (p: IconProps) => (
  <svg {...baseIcon(p)}>
    <path d="M17 15.5v1.7l1 .625" />
    <path d="M21 8.936V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3.935" />
    <path d="M3 9h9.873M8 2v3M16 2v3" />
    <circle cx="17" cy="17" r="5" />
  </svg>
)

// Tabovi aplikacije (donji meni na telefonu, prekidač na računaru).
export const IconSchedule = (p: IconProps) => (
  <svg {...baseIcon(p)}><path d="M8 2v3M16 2v3" /><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 9h18M7.5 13h4M7.5 17h7" /></svg>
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
  <svg {...baseIcon(p)}><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></svg>
)

// Zvonce: notifikacije i prijava ispita. Popunjeno = uključene su.
const ZVONO = 'M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326'
export const IconBell = (p: IconProps) => (
  <svg {...baseIcon(p)}><path d="M10.268 21a2 2 0 0 0 3.464 0" /><path d={ZVONO} /></svg>
)
export const IconBellFilled = (p: IconProps) => (
  <svg {...baseIcon(p)}><path d="M10.268 21a2 2 0 0 0 3.464 0" /><path d={ZVONO} fill="currentColor" /></svg>
)

// Krug sa i: obaveštenje (izmena rasporeda i rokova, savet u turi).
export const IconInfo = (p: IconProps) => (
  <svg {...baseIcon(p)}><circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" /></svg>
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
  <svg {...baseIcon(p)}>
    <path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z" />
    <path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12" />
    <path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17" />
  </svg>
)

export const IconBook = (p: IconProps) => (
  <svg {...baseIcon(p)}><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20" /></svg>
)

export const IconGrupa = (p: IconProps) => (
  <svg {...baseIcon(p)}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg>
)

export const IconImage = (p: IconProps) => (
  <svg {...baseIcon(p)}><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" /></svg>
)

export const IconFeedback = (p: IconProps) => (
  <svg {...baseIcon(p)}>
    <path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719" />
    <path d="M12 8v4M12 16h.01" />
  </svg>
)

export const IconMail = (p: IconProps) => (
  <svg {...baseIcon(p)}><path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7" /><rect x="2" y="4" width="20" height="16" rx="2" /></svg>
)

export const IconCoffee = (p: IconProps) => (
  <svg {...baseIcon(p)}>
    <path d="M6 2v2M10 2v2M14 2v2" />
    <path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1" />
  </svg>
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
