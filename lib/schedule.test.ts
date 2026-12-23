import { describe, it, expect } from 'vitest'
import type { SemesterData } from './types'
import { uniqueInitials } from './schedule'
import {
  findGroup,
  getScheduleForGroup,
  getProgramsForYear,
  getElectivesForGroup,
  uniqueSubjectsForGroup,
  kratkaSala,
  subjectInitials,
} from './schedule'

describe('kratkaSala', () => {
  it('skraćuje amfiteatre, i kad je termin u više sala', () => {
    expect(kratkaSala('Amfiteatar 1')).toBe('Amf 1')
    expect(kratkaSala('Amfiteatar 1, Amfiteatar 2')).toBe('Amf 1, Amf 2')
  })

  it('ostale sale ne dira', () => {
    expect(kratkaSala('62')).toBe('62')
    expect(kratkaSala('Čitaonica')).toBe('Čitaonica')
  })
})

describe('subjectInitials', () => {
  it('uzima prvo slovo reči, bez veznika', () => {
    expect(subjectInitials('Arhitektura računara i operativni sistemi')).toBe('ARO')
    expect(subjectInitials('Matematika 3')).toBe('M3')
    expect(subjectInitials('Interakcija čovek-računar')).toBe('IČ')
  })

  it('preskače dodatak u zagradi', () => {
    expect(subjectInitials('Programiranje 1 (NA)')).toBe('P1')
    expect(subjectInitials('Implementacija IS (projekat)')).toBe('II')
  })

  it('ne uzima crtu ni tačku kao inicijal', () => {
    expect(subjectInitials('Analitika performansi - osnovni koncepti')).toBe('APO')
    expect(subjectInitials('Napredne .NET tehnologije')).toBe('NNT')
  })
})

// Sintetički semestar: dva IST opsega + jedna MiO grupa "Svi".
// Opsezi prate FON format "Od - Do" sa ivicama "A-" i "Š-".
const DATA: SemesterData = {
  semester: 'Zimski 2025/26',
  year: 2,
  groups: {
    B1: { program: 'Informacioni sistemi', range: 'A- - Lekić' },
    B2: { program: 'Informacioni sistemi', range: 'Leković - Š-' },
    B9: { program: 'Finansijski menadžment', range: 'Svi' },
  },
  entries: [
    { day: 'Ponedeljak', subject: 'Baze podataka', type: 'Predavanje', type_short: 'P', groups: ['B1', 'B2'], start: '08:15', end: '10:00', room: '101' },
    { day: 'Utorak', subject: 'Numerička analiza', type: 'Vežbe', type_short: 'V', groups: ['B1'], start: '10:15', end: '12:00', room: '102' },
    { day: 'Sreda', subject: 'Finansije', type: 'Predavanje', type_short: 'P', groups: ['B9'], start: '08:15', end: '10:00', room: '201' },
  ],
} as unknown as SemesterData

describe('findGroup - opsezi prezimena', () => {
  it('bira grupu po opsegu (leva/desna ivica)', () => {
    expect(findGroup(DATA, 'Anić', 'Informacioni sistemi')).toBe('B1')
    expect(findGroup(DATA, 'Petrović', 'Informacioni sistemi')).toBe('B2')
  })

  it('koristi SRPSKI (ćirilični) redosled, ne latinični', () => {
    // Ž je u ćiriličnom redosledu rano (ж=08), pa "Žarić" pada u prvi opseg
    // A- - Lekić, a ne u poslednji. Ovo štiti izbor kolacije od regresije.
    expect(findGroup(DATA, 'Žarić', 'Informacioni sistemi')).toBe('B1')
  })

  it('granica opsega je inkluzivna', () => {
    expect(findGroup(DATA, 'Lekić', 'Informacioni sistemi')).toBe('B1')
    expect(findGroup(DATA, 'Leković', 'Informacioni sistemi')).toBe('B2')
  })

  it('c -> ć fallback: "Lekic" (između granica) se razreši kao "Lekić" -> B1', () => {
    // "Lekic" sirovo pada između Lekić i Leković -> nijedan opseg; fallback
    // zameni c->ć pa "Lekić" tačno pogodi gornju granicu B1.
    expect(findGroup(DATA, 'Lekic', 'Informacioni sistemi')).toBe('B1')
  })

  it('program "Svi" opseg uvek pogađa', () => {
    expect(findGroup(DATA, 'BiloKo', 'Finansijski menadžment')).toBe('B9')
  })

  it('bez programa pretražuje sve grupe', () => {
    expect(findGroup(DATA, 'Anić', null)).toBe('B1')
  })

  it('nepostojeći program -> null', () => {
    expect(findGroup(DATA, 'Anić', 'Ne postoji')).toBeNull()
  })

  it('"do" sa crtom obuhvata sva prezimena na to slovo (zimski 2026/27)', () => {
    const data = {
      ...DATA,
      groups: {
        A3: { program: 'ISiT', range: 'Dobrosavljević - I-' },
        A4: { program: 'ISiT', range: 'Jakovljević - Kocić' },
        C3: { program: 'ISiT', range: 'Ječmenica - Lj-' },
        C4: { program: 'ISiT', range: 'M- - Mićić' },
      },
    } as unknown as SemesterData
    expect(findGroup(data, 'Ilić', 'ISiT')).toBe('A3')
    expect(findGroup(data, 'Jakovljević', 'ISiT')).toBe('A4')
    expect(findGroup(data, 'Lukić', 'ISiT')).toBe('C3')
    expect(findGroup(data, 'Ljubić', 'ISiT')).toBe('C3')
    expect(findGroup(data, 'Marković', 'ISiT')).toBe('C4')
  })
})

describe('getScheduleForGroup', () => {
  it('vraća samo unose te grupe', () => {
    const b1 = getScheduleForGroup(DATA, 'B1')
    expect(b1.map(e => e.subject).sort()).toEqual(['Baze podataka', 'Numerička analiza'])
    const b9 = getScheduleForGroup(DATA, 'B9')
    expect(b9.map(e => e.subject)).toEqual(['Finansije'])
  })
})

describe('getProgramsForYear', () => {
  it('vraća jedinstvene programe, sortirane', () => {
    expect(getProgramsForYear(DATA)).toEqual(['Finansijski menadžment', 'Informacioni sistemi'])
  })
})

// Zimski 2. i 3. godine: FON grupe su samo "ISiT", a student bira modul.
const ZAJEDNO = {
  semester: 'Zimski 2026/27',
  year: 3,
  groups: {
    C1: { program: 'ISiT', range: 'A- - G-' },
    C2: { program: 'ISiT', range: 'D- - Š-' },
    C11: { program: 'Finansijski menadžment', range: 'Svi' },
  },
  entries: [],
} as unknown as SemesterData

// Letnji iste godine: grupe po modulima, sa drugim oznakama.
const PO_MODULIMA = {
  semester: 'Letnji 2026/27',
  year: 3,
  groups: {
    C2: { program: 'Informacione tehnologije', range: 'A- - Š-' },
    C4: { program: 'Softversko inženjerstvo', range: 'A- - Marjanović' },
    C5: { program: 'Softversko inženjerstvo', range: 'Martinović - Š-' },
  },
  entries: [],
} as unknown as SemesterData

describe('ISiT moduli', () => {
  it('od 2. godine se umesto "ISiT" nude moduli', () => {
    const p = getProgramsForYear(ZAJEDNO)
    expect(p).not.toContain('ISiT')
    expect(p).toContain('Softversko inženjerstvo')
    expect(p).toContain('Finansijski menadžment')
  })

  it('1. godina ostaje ISiT/MiO', () => {
    const prva = { ...ZAJEDNO, year: 1 } as unknown as SemesterData
    expect(getProgramsForYear(prva)).toContain('ISiT')
  })

  it('modul nalazi grupu među "ISiT" grupama, a u letnjem među svojim', () => {
    expect(findGroup(ZAJEDNO, 'Petrović', 'Softversko inženjerstvo')).toBe('C2')
    expect(findGroup(PO_MODULIMA, 'Petrović', 'Softversko inženjerstvo')).toBe('C5')
    expect(findGroup(PO_MODULIMA, 'Anić', 'Softversko inženjerstvo')).toBe('C4')
  })
})

describe('uniqueSubjectsForGroup', () => {
  it('vraća sortiranu listu jedinstvenih predmeta grupe', () => {
    expect(uniqueSubjectsForGroup(DATA, 'B1')).toEqual(['Baze podataka', 'Numerička analiza'])
    expect(uniqueSubjectsForGroup(DATA, 'B9')).toEqual(['Finansije'])
  })
})

describe('getElectivesForGroup', () => {
  it('predmet koji nije u svim grupama programa = izborni', () => {
    // Numerička analiza je samo u B1 (ne u B2) unutar "Informacioni sistemi".
    expect(getElectivesForGroup(DATA, 'B1')).toEqual(['Numerička analiza'])
  })

  it('zajednički predmet nije izborni', () => {
    // Baze podataka su u B1 i B2 -> nisu izborni.
    expect(getElectivesForGroup(DATA, 'B1')).not.toContain('Baze podataka')
  })
})

describe('uniqueInitials', () => {
  it('kad se inicijali ne ponavljaju, ostaju obični', () => {
    expect(uniqueInitials([
      'Modelovanje poslovnih procesa',
      'Modelovanje i simulacija',
      'Interakcija čovek-računar',
    ])).toEqual({
      'Modelovanje poslovnih procesa': 'MPP',
      'Modelovanje i simulacija': 'MS',
      'Interakcija čovek-računar': 'IČ',
    })
  })

  it('istim inicijalima dodaje slova prve reči po kojoj se razlikuju', () => {
    expect(uniqueInitials(['Upravljanje projektima', 'Upravljanje promenama'])).toEqual({
      'Upravljanje projektima': 'UProj',
      'Upravljanje promenama': 'UProm',
    })
    expect(uniqueInitials(['Menadžment', 'Marketing', 'Multimediji'])).toEqual({
      'Menadžment': 'Me', 'Marketing': 'Ma', 'Multimediji': 'Mu',
    })
  })

  it('broj na kraju naziva ne otpada zbog reza na tri slova', () => {
    expect(uniqueInitials(['Engleski jezik struke 1', 'Engleski jezik struke 2'])).toEqual({
      'Engleski jezik struke 1': 'EJS1',
      'Engleski jezik struke 2': 'EJS2',
    })
  })

  it('isti naziv sa dodatkom u zagradi dobija taj dodatak', () => {
    expect(uniqueInitials(['Programiranje 1', 'Programiranje 1 (NA)'])).toEqual({
      'Programiranje 1': 'P1',
      'Programiranje 1 (NA)': 'P1NA',
    })
  })

  it('oznake su uvek različite i ne zavise od redosleda', () => {
    const predmeti = [
      'Projektovanje softvera', 'Proizvodni sistemi', 'Poslovni informacioni sistemi',
      'Projektovanje informacionih sistema', 'Ekonomija', 'E-obrazovanje', 'Strateški menadžment',
      'Strateški marketing', 'Sistem menadžmenta zdravlja i bezbednosti na radu',
      'Sistem menadžmenta zdravlja i bezbednosti na radu i životne sredine', 'Moj događaj', 'MD',
    ]
    const a = uniqueInitials(predmeti)
    expect(new Set(Object.values(a)).size).toBe(predmeti.length)
    expect(uniqueInitials([...predmeti].reverse())).toEqual(a)
  })

  it('broj dodat zbog sudara ne pravi novi sudar', () => {
    const predmeti = ['Advanced B1 Object (y)', 'Advanced Basic Oa', 'Alfa B 1 One 2.', 'Arbitrary B 1 Organization (x)']
    expect(new Set(Object.values(uniqueInitials(predmeti))).size).toBe(predmeti.length)
  })
})
