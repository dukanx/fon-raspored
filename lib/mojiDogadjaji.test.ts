import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mojiDogadjaji, spojiDogadjaje } from './mojiDogadjaji'
import { app } from './storage'
import { postaviMemStorage, ukloniStorage } from './testStorage'
import type { CustomRokEntry } from './types'

const D = (id: string, subject: string, extra: Partial<CustomRokEntry> = {}): CustomRokEntry => ({
  id, custom: true, subject, type: 'U', date: '2027-01-20', start: '10:00', end: '10:30', rooms: ['012'], note: '', ...extra,
})

const upisi = (kljuc: string, v: unknown) => window.localStorage.setItem(kljuc, JSON.stringify(v))
const naslovi = (l: CustomRokEntry[]) => l.map(e => e.subject)

beforeEach(postaviMemStorage)
afterEach(ukloniStorage)

describe('mojiDogadjaji', () => {
  it('bez ičega sačuvanog je prazno i ništa ne upisuje', () => {
    expect(mojiDogadjaji()).toEqual([])
    expect(window.localStorage.length).toBe(0)
  })

  it('prenosi događaje iz svih grupa i briše stare ključeve', () => {
    upisi('fon_custom_rok_D2', [D('a', 'Statistika')])
    upisi('fon_custom_rok_C13', [D('b', 'Ekonomija'), D('c', 'Konsultacije')])
    expect(naslovi(mojiDogadjaji()).sort()).toEqual(['Ekonomija', 'Konsultacije', 'Statistika'])
    expect(naslovi(app.dogadjaji.get()).sort()).toEqual(['Ekonomija', 'Konsultacije', 'Statistika'])
    expect(window.localStorage.getItem('fon_custom_rok_D2')).toBeNull()
    expect(window.localStorage.getItem('fon_custom_rok_C13')).toBeNull()
  })

  it('ostaju isti pri drugom čitanju, a obrisan se ne vraća', () => {
    upisi('fon_custom_rok_D2', [D('a', 'Statistika'), D('b', 'Ekonomija')])
    const prvi = mojiDogadjaji()
    expect(mojiDogadjaji()).toEqual(prvi)
    app.dogadjaji.set(prvi.filter(e => e.id !== 'a'))
    expect(naslovi(mojiDogadjaji())).toEqual(['Ekonomija'])
  })

  it('stare dodaje na već prenesene, ne preko njih', () => {
    app.dogadjaji.set([D('a', 'Statistika')])
    upisi('fon_custom_rok_C13', [D('b', 'Ekonomija')])
    expect(naslovi(mojiDogadjaji())).toEqual(['Statistika', 'Ekonomija'])
  })

  it('isti događaj unet u dve grupe ostaje jednom', () => {
    upisi('fon_custom_rok_D2', [D('a', 'Statistika', { rooms: ['012', '013'] })])
    upisi('fon_custom_rok_C13', [D('b', 'Statistika', { rooms: ['013', '012'] })])
    expect(mojiDogadjaji()).toHaveLength(1)
  })

  it('ne dira ostale ključeve, ni neispravan stari zapis', () => {
    upisi('fon_rok_hidden_D2', [])
    upisi('fon_custom_rok_D2', { nije: 'lista' })
    expect(mojiDogadjaji()).toEqual([])
    expect(window.localStorage.getItem('fon_rok_hidden_D2')).toBe('[]')
    expect(window.localStorage.getItem('fon_custom_rok_D2')).not.toBeNull()
  })

  it('kad upis ne uspe, stari zapisi ostaju, a događaji se ipak vide', () => {
    upisi('fon_custom_rok_D2', [D('a', 'Statistika')])
    window.localStorage.setItem = () => { throw new Error('QuotaExceededError') }
    expect(naslovi(mojiDogadjaji())).toEqual(['Statistika'])
    expect(window.localStorage.getItem('fon_custom_rok_D2')).not.toBeNull()
  })
})

describe('spojiDogadjaje', () => {
  it('različiti događaji sa istim id-jem ostaju oba, sa različitim id-jem', () => {
    const spojeni = spojiDogadjaje([D('a', 'Statistika')], [D('a', 'Ekonomija')])
    expect(naslovi(spojeni)).toEqual(['Statistika', 'Ekonomija'])
    expect(new Set(spojeni.map(e => e.id)).size).toBe(2)
  })
})
