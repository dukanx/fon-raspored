import { describe, it, expect } from 'vitest'
import { spisakSala } from './sale'

// Neprelomivi razmak posle "i" je tu samo zbog preloma reda.
const spisak = (sale: string[]) => spisakSala(sale).replace(/\u00a0/g, ' ')

describe('spisakSala', () => {
  it('uzastopne sale su opseg, a vrste se odvajaju zarezom', () => {
    expect(spisak(['13', '14', '15', '16', '17', '18', 'Amfiteatar 1', 'Amfiteatar 2', 'Amfiteatar 3', 'Čitaonica']))
      .toBe('Sale 13-18, amfiteatri 1-3, čitaonica')
  })

  it('sale na preskok se pišu jedna po jedna', () => {
    expect(spisak(['13', '15', '18', '20'])).toBe('Sale 13, 15, 18 i 20')
    expect(spisak(['12', '13', '14', '21', 'Amfiteatar 1', 'Amfiteatar 3'])).toBe('Sale 12-14 i 21, amfiteatri 1 i 3')
  })

  it('dve uzastopne nisu opseg', () => {
    expect(spisak(['40', '41'])).toBe('Sale 40 i 41')
  })

  it('redosled i ponavljanje u podacima ne smetaju', () => {
    expect(spisak(['11', '09', '08', '07', '09'])).toBe('Sale 07-09 i 11')
  })

  it('jedna sala, i sale koje je student sam upisao', () => {
    expect(spisak(['20'])).toBe('Sala 20')
    expect(spisak(['Amfiteatar 5'])).toBe('Amfiteatar 5')
    expect(spisak(['Čitaonica'])).toBe('Čitaonica')
    expect(spisak(['012', 'B009'])).toBe('Sala 012, B009')
    expect(spisak([])).toBe('')
  })
})
