import { describe, it, expect } from 'vitest'
import { noviKoraci, poljaKoraka, KORACI } from './koraci'

describe('noviKoraci', () => {
  it('ide redom i svaki korak javlja jednom', () => {
    expect(noviKoraci([], 'dodir')).toEqual(['dodir'])
    expect(noviKoraci(['dodir'], 'dodir')).toEqual([])
    expect(noviKoraci(['dodir'], 'godina')).toEqual(['godina'])
    expect(noviKoraci(['dodir', 'godina'], 'dodir')).toEqual([])
  })

  it('preskočen korak se dopuni (grupa izabrana direktno, bez prezimena)', () => {
    expect(noviKoraci(['dodir', 'godina'], 'predmeti')).toEqual(['podaci', 'predmeti'])
    expect(noviKoraci([], 'gotovo')).toEqual([...KORACI])
  })

  it('pamti ko nije našao grupu i ko je posle toga ipak prošao', () => {
    const vec = ['dodir', 'godina', 'podaci']
    expect(noviKoraci(vec, 'bez-grupe')).toEqual(['bez-grupe'])
    expect(noviKoraci([...vec, 'bez-grupe'], 'vise-grupa')).toEqual(['vise-grupa'])
    expect(noviKoraci([...vec, 'bez-grupe', 'vise-grupa'], 'predmeti')).toEqual(['predmeti', 'bez-grupe-prosao', 'vise-grupa-prosao'])
    // Vratio se da promeni podatke: grupu je već imao, pa ovo nije odustajanje.
    expect(noviKoraci([...vec, 'predmeti'], 'bez-grupe')).toEqual([])
  })

  it('tuđ podeljen raspored nije odustajanje i posle njega se ne broji dalje', () => {
    expect(noviKoraci([], 'link')).toEqual(['link'])
    expect(noviKoraci(['dodir'], 'link')).toEqual(['link-sa-pocetne'])
    expect(noviKoraci(['link'], 'predmeti')).toEqual([])
    expect(noviKoraci(['dodir', 'link-sa-pocetne'], 'gotovo')).toEqual([])
  })

  it('posle potvrđenih predmeta se više ništa ne broji', () => {
    expect(noviKoraci([...KORACI], 'bez-grupe')).toEqual([])
    expect(noviKoraci([...KORACI], 'link')).toEqual([])
  })
})

describe('poljaKoraka (server)', () => {
  it('samo poznati koraci, svaki jednom', () => {
    expect(poljaKoraka(['dodir', 'dodir', 'godina', 'admin', 5, null])).toEqual(['korak:dodir', 'korak:godina'])
    expect(poljaKoraka('dodir')).toEqual([])
    expect(poljaKoraka(undefined)).toEqual([])
  })
})
