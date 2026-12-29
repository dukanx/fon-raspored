import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import {
  opisSala, redoviRasporeda, redoviRokova, sazetakIzmena, sekcijeIzmena, uzBroj, type RedIzmene,
} from './redoviIzmena'
import { odlukaORokovima, otisakRoka, poRoku, promeneRoka, videniRokovi } from './izmeneRokova'
import { otisak, promene } from './izmene'
import type { DayOfWeek, RokData, RokEntry, ScheduleEntry } from './types'

const DANAS = '2026-12-22'
const ROK = { rok: 'Januarski', tip: 'ispit' } as const

const T = (date: string, start: string, end: string, rooms: string[], note = '', type: string | undefined = 'P', subject = 'Matematika 3'): RokEntry =>
  ({ subject, type, date, start, end, rooms, note })

const rokovi = (bilo: RokEntry[], sada: RokEntry[], r: Pick<RokData, 'rok' | 'tip'> = ROK) =>
  redoviRokova(promeneRoka(r, otisakRoka(bilo), otisakRoka(sada), () => true, DANAS))

// "[sre, 13. jan] 13:30 | Matematika 3 | pismeni | bilo uto, 19. jan": u
// uglastim zagradama je ono što je u prozoru istaknuto kao novo.
const red = (r: RedIzmene) =>
  [r.levo.map(d => (d.novo ? `[${d.tekst}]` : d.tekst)).join(' '), r.predmet, r.sta, r.staro && `bilo ${r.staro}`]
    .filter(Boolean).join(' | ')

describe('redoviRokova', () => {
  it('drugi dan: nov datum je istaknut, sale se ne pominju', () => {
    const r = rokovi([T('2027-01-19', '10:30', '12:15', ['1'])], [T('2027-01-13', '13:30', '15:15', ['2'])])
    expect(r.map(x => x.vrsta)).toEqual(['dan'])
    expect(r.map(red)).toEqual(['[sre, 13. jan] 13:30 | Matematika 3 | pismeni | bilo uto, 19. jan'])
  })

  it('smene istog ispita su jedan red', () => {
    const r = rokovi(
      [T('2027-01-19', '10:30', '12:15', ['1'], 'I smena'), T('2027-01-19', '12:30', '14:15', ['1'], 'II smena')],
      [T('2027-01-13', '13:30', '15:15', ['2'], 'I smena'), T('2027-01-13', '15:45', '17:30', ['2'], 'II smena')],
    )
    expect(r.map(red)).toEqual(['[sre, 13. jan] 13:30 i 15:45 | Matematika 3 | pismeni | bilo uto, 19. jan'])
  })

  it('od tri smene nadalje: početak prve', () => {
    const smene = (d: string) => ['08:00', '10:00', '12:00'].map((s, i) => T(d, s, '', ['1'], `${'I'.repeat(i + 1)} smena`))
    expect(rokovi(smene('2027-01-19'), smene('2027-01-13')).map(red))
      .toEqual(['[sre, 13. jan] od 08:00 | Matematika 3 | pismeni | bilo uto, 19. jan'])
  })

  it('ispit koji je dobio smene i dalje je isti ispit', () => {
    const r = rokovi(
      [T('2027-01-19', '10:30', '12:15', ['1'])],
      [T('2027-01-13', '13:30', '15:15', ['2'], 'I smena'), T('2027-01-13', '15:45', '17:30', ['2'], 'II smena')],
    )
    expect(r.map(x => x.vrsta)).toEqual(['dan'])
  })

  it('menja se samo jedna smena: piše koja', () => {
    const prva = T('2027-01-19', '10:30', '12:15', ['1'], 'I smena')
    const druga = T('2027-01-19', '12:30', '14:15', ['1'], 'II smena')
    expect(rokovi([prva, druga], [prva, { ...druga, start: '13:00', end: '14:45' }]).map(red))
      .toEqual(['uto, 19. jan [13:00] | Matematika 3 | pismeni, II smena | bilo 12:30'])
    expect(rokovi([prva, druga], [prva]).map(red)).toEqual(['uto, 19. jan 12:30 | Matematika 3 | pismeni, II smena'])
  })

  it('smene u različitim danima: svaka u svom redu', () => {
    const r = rokovi(
      [T('2027-01-19', '10:30', '12:15', ['1'], 'I smena'), T('2027-01-19', '12:30', '14:15', ['1'], 'II smena')],
      [T('2027-01-13', '10:30', '12:15', ['1'], 'I smena'), T('2027-01-14', '12:30', '14:15', ['1'], 'II smena')],
    )
    expect(r.map(red)).toEqual([
      '[sre, 13. jan] 10:30 | Matematika 3 | pismeni, I smena | bilo uto, 19. jan',
      '[čet, 14. jan] 12:30 | Matematika 3 | pismeni, II smena | bilo uto, 19. jan',
    ])
  })

  it('ispit koji traje dva dana: svaki dan u svom redu, sa svojim vremenom', () => {
    const u = (d: string, s: string) => T(d, s, '', ['1'], '', 'U')
    expect(rokovi([u('2027-01-28', '08:00')], [u('2027-01-26', '08:00'), u('2027-01-27', '15:15')]).map(red)).toEqual([
      '[uto, 26. jan] 08:00 | Matematika 3 | usmeni | bilo čet, 28. jan',
      '[sre, 27. jan] 15:15 | Matematika 3 | usmeni | bilo čet, 28. jan',
    ])
    expect(rokovi(
      [u('2027-01-19', '08:00'), u('2027-01-23', '08:00')], [u('2027-01-19', '09:00'), u('2027-01-22', '08:00')],
    ).map(red)).toEqual([
      'uto, 19. jan [09:00] | Matematika 3 | usmeni | bilo 08:00',
      '[pet, 22. jan] 08:00 | Matematika 3 | usmeni | bilo sub, 23. jan',
    ])
    expect(rokovi([u('2027-01-26', '08:00'), u('2027-01-27', '08:00')], [u('2027-01-28', '08:00')]).map(red))
      .toEqual(['[čet, 28. jan] 08:00 | Matematika 3 | usmeni | bilo uto, 26. jan i sre, 27. jan'])
  })

  it('isti dan: istaknuto je samo ono što se promenilo', () => {
    const t = T('2027-01-11', '15:30', '17:45', ['6'])
    expect(rokovi([t], [{ ...t, start: '15:15', end: '17:30' }]).map(red))
      .toEqual(['pon, 11. jan [15:15] | Matematika 3 | pismeni | bilo 15:30'])
    expect(rokovi([t], [{ ...t, rooms: ['4', '5'] }]).map(red))
      .toEqual(['pon, 11. jan 15:30 [sale 4 i 5] | Matematika 3 | pismeni | bilo sala 6'])
    expect(rokovi([t], [{ ...t, start: '15:15', rooms: ['4'] }]).map(red))
      .toEqual(['pon, 11. jan [15:15] [sala 4] | Matematika 3 | pismeni | bilo 15:30, sala 6'])
  })

  it('pomeren samo kraj: piše i početak i kraj', () => {
    const t = T('2027-01-11', '15:30', '17:45', ['6'])
    expect(rokovi([t], [{ ...t, end: '17:00' }]).map(red))
      .toEqual(['pon, 11. jan [15:30-17:00] | Matematika 3 | pismeni | bilo 15:30-17:45'])
  })

  it('isti broj drugih sala: "druge sale", ne "4 sala" umesto "4 sala"', () => {
    const t = T('2027-01-11', '15:30', '17:45', ['1', '2', '3', '4'])
    expect(rokovi([t], [{ ...t, rooms: ['5', '6', '7', '8'] }]).map(red))
      .toEqual(['pon, 11. jan 15:30 [druge sale] | Matematika 3 | pismeni'])
  })

  it('promenjena samo oznaka smene ili napomena: to i piše, a ne "drugo vreme"', () => {
    const t = T('2027-01-11', '15:30', '17:45', ['6'], 'I smena')
    const smena = rokovi([t], [{ ...t, note: 'II smena' }])
    expect(smena.map(red)).toEqual(['pon, 11. jan 15:30 [II smena] | Matematika 3 | pismeni | bilo I smena'])
    expect(sekcijeIzmena(smena)[0].naslov).toBe('Isti dan, druga smena')
    expect(sazetakIzmena(smena)).toBe('1 termin ima samo drugu smenu.')
    const napomena = rokovi([{ ...t, note: '' }], [{ ...t, note: 'test' }])
    expect(napomena.map(red)).toEqual(['pon, 11. jan 15:30 [test] | Matematika 3 | pismeni | bilo bez oznake'])
    expect(sazetakIzmena(napomena)).toBe('1 termin ima samo drugu napomenu.')
  })

  it('smene zamenile sale: i to je izmena sale', () => {
    const s = (start: string, sala: string, note: string) => T('2027-01-11', start, '', [sala], note)
    const r = rokovi([s('10:00', '1', 'I smena'), s('12:00', '2', 'II smena')], [s('10:00', '2', 'I smena'), s('12:00', '1', 'II smena')])
    expect(r.map(red)).toEqual(['pon, 11. jan 10:00 i 12:00 [druge sale] | Matematika 3 | pismeni'])
    expect(sazetakIzmena(r)).toBe('1 termin ima samo drugu salu.')
  })

  it('nov i uklonjen termin', () => {
    const t = T('2027-01-11', '15:30', '17:45', ['6'])
    expect(rokovi([], [t]).map(r => [r.vrsta, red(r)])).toEqual([['novo', '[pon, 11. jan] 15:30 | Matematika 3 | pismeni']])
    expect(rokovi([t], []).map(r => [r.vrsta, red(r)])).toEqual([['nema', 'pon, 11. jan 15:30 | Matematika 3 | pismeni']])
  })

  it('kolokvijum', () => {
    const k = (d: string) => T(d, '10:00', '11:30', ['1'], '', undefined)
    expect(rokovi([k('2027-01-10')], [k('2027-01-11')], { rok: 'Drugi zimski', tip: 'kolokvijum' }).map(red))
      .toEqual(['[pon, 11. jan] 10:00 | Matematika 3 | kolokvijum | bilo ned, 10. jan'])
  })
})

// Izmena od 22. 12. 2026. za predmete treće godine ISiT-a: stari rokovi iz
// fajla, a novi ručno prepisani, da test ne zavisi od budućih rokova.
describe('stvarna izmena od 22. 12. 2026.', () => {
  const stari = JSON.parse(readFileSync(new URL('../public/data/rokovi-pre-22-12.json', import.meta.url), 'utf-8')) as RokData[]
  const PS = 'Projektovanje softvera'
  const TS = 'Teorija sistema'
  const feb = stari.find(r => r.rok === 'Februarski')!
  const novi: RokData = {
    ...feb,
    entries: [
      ...feb.entries.filter(e => e.subject !== PS && e.subject !== TS),
      T('2027-02-09', '14:15', '16:30', ['5'], 'I smena', 'P', PS),
      T('2027-02-23', '09:00', '14:00', ['60', '61', '62'], 'odbrana sem.', 'P', PS),
      T('2027-02-23', '12:00', '14:15', ['Amfiteatar 4', 'Amfiteatar 5'], '', 'U', PS),
      ...feb.entries.filter(e => e.subject === TS)
        .map(e => (e.type === 'P' ? { ...e, start: '15:15', end: '17:30' } : { ...e, start: '17:00', end: '18:00' })),
    ],
  }
  const o = odlukaORokovima(videniRokovi([feb]), [novi], () => p => p === PS || p === TS, DANAS)
  const redovi = o.tip === 'baner' ? poRoku(o.promene).flatMap(g => redoviRokova(g.promene)) : []

  it('prvo drugi dan po datumu, pa isti dan; odbrana seminarskog je zaseban red', () => {
    expect(sekcijeIzmena(redovi).map(s => [s.naslov, s.redovi.map(red)])).toEqual([
      ['Pomereno na drugi dan', [
        '[uto, 9. feb] 14:15 | Projektovanje softvera | pismeni | bilo uto, 2. feb',
        '[uto, 23. feb] 09:00 | Projektovanje softvera | pismeni, odbrana sem. | bilo pon, 22. feb',
        '[uto, 23. feb] 12:00 | Projektovanje softvera | usmeni | bilo pon, 22. feb',
      ]],
      ['Isti dan, drugo vreme', [
        'pon, 1. feb [15:15] | Teorija sistema | pismeni | bilo 15:30',
        'čet, 18. feb [17:00] | Teorija sistema | usmeni | bilo 16:00',
      ]],
    ])
  })

  it('rečenica u zatvorenom prozoru', () => {
    expect(sazetakIzmena(redovi)).toBe('3 termina su pomerena na drugi dan, a 2 imaju samo drugo vreme.')
  })
})

describe('redoviRasporeda', () => {
  const N = (day: DayOfWeek, start: string, room: string, type_short: 'P' | 'V' = 'P'): ScheduleEntry => ({
    subject: 'Baze', type_short, day, start, room, end: '', groups: ['A1'], type: 'Predavanje',
  })
  const redovi = (bilo: ScheduleEntry[], sada: ScheduleEntry[]) =>
    redoviRasporeda(promene(otisak(bilo), otisak(sada), () => true))

  it('drugi dan, drugo vreme i druga sala', () => {
    expect(redovi([N('Ponedeljak', '08:15', '6')], [N('Sreda', '12:15', '6')]).map(red))
      .toEqual(['[Sre 12:15] sala 6 | Baze | predavanja | bilo Pon 08:15'])
    expect(redovi([N('Ponedeljak', '08:15', '6', 'V')], [N('Ponedeljak', '10:15', '7', 'V')]).map(red))
      .toEqual(['[Pon 10:15] [sala 7] | Baze | vežbe | bilo Pon 08:15, sala 6'])
    expect(redovi([N('Ponedeljak', '08:15', 'Amfiteatar 3')], [N('Ponedeljak', '08:15', 'Amfiteatar 1')]).map(red))
      .toEqual(['Pon 08:15 [Amfiteatar 1] | Baze | predavanja | bilo Amfiteatar 3'])
  })

  it('dva termina istog predmeta: uparuje se isti dan sa istim danom', () => {
    const r = redovi(
      [N('Ponedeljak', '08:15', '6'), N('Petak', '08:15', '6')],
      [N('Utorak', '08:15', '6'), N('Petak', '10:15', '6')],
    )
    expect(r.map(red)).toEqual([
      '[Uto 08:15] sala 6 | Baze | predavanja | bilo Pon 08:15',
      '[Pet 10:15] sala 6 | Baze | predavanja | bilo Pet 08:15',
    ])
    expect(r.map(x => x.vrsta)).toEqual(['dan', 'isti'])
  })

  it('termin kog više nema i dodat termin', () => {
    const [a, b] = [N('Ponedeljak', '08:15', '6'), N('Petak', '08:15', '6')]
    expect(redovi([a, b], [a]).map(r => r.vrsta)).toEqual(['nema'])
    expect(redovi([a], [a, b]).map(r => r.vrsta)).toEqual(['novo'])
  })
})

describe('sazetakIzmena', () => {
  const r = (vrsta: RedIzmene['vrsta'], n: number, menja: RedIzmene['menja'] = []): RedIzmene[] =>
    Array.from({ length: n }, (_, i) => ({ kljuc: `${vrsta}${i}`, vrsta, predmet: '', sta: '', levo: [], staro: '', menja }))

  it.each([
    [r('dan', 1), '1 termin je pomeren na drugi dan.'],
    [[...r('dan', 12), ...r('isti', 4, ['vreme'])], '12 termina je pomereno na drugi dan, a 4 imaju samo drugo vreme.'],
    [r('isti', 1, ['sala']), '1 termin ima samo drugu salu.'],
    [[...r('isti', 2, ['sala']), ...r('isti', 3, ['vreme'])], '5 termina ima samo drugo vreme ili salu.'],
    [[...r('dan', 2), ...r('novo', 1), ...r('nema', 1)], '2 termina su pomerena na drugi dan, 1 je nov, a 1 je izbačen.'],
    [r('nema', 1), '1 termin je izbačen.'],
    [r('nema', 3), '3 termina su izbačena.'],
    [r('nema', 5), '5 termina je izbačeno.'],
    [r('nema', 21), '21 termin je izbačen.'],
    [r('novo', 2), '2 termina su nova.'],
    [[...r('dan', 21), ...r('isti', 5, ['vreme'])], '21 termin je pomeren na drugi dan, a 5 ima samo drugo vreme.'],
  ] as [RedIzmene[], string][])('%#', (redovi, ocekivano) => {
    expect(sazetakIzmena(redovi)).toBe(ocekivano)
  })
})

describe('uzBroj', () => {
  it.each([
    [1, '1 a'], [2, '2 b'], [4, '4 b'], [5, '5 c'], [11, '11 c'], [12, '12 c'], [14, '14 c'], [21, '21 a'],
    [22, '22 b'], [111, '111 c'], [112, '112 c'],
  ] as [number, string][])('%i', (n, ocekivano) => {
    expect(uzBroj(n, 'a', 'b', 'c')).toBe(ocekivano)
  })
})

describe('opisSala', () => {
  it('jedna, dve, amfiteatri i mnogo sala', () => {
    expect([[], ['6'], ['4', '5'], ['Amfiteatar 1', 'Amfiteatar 2'], ['1', '2', '3', '4']].map(opisSala))
      .toEqual(['bez sale', 'sala 6', 'sale 4 i 5', 'Amfiteatar 1 i Amfiteatar 2', '4 sala'])
  })
})
