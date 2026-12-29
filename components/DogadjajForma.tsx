'use client'

import { useState } from 'react'
import type { CustomRokEntry } from '@/lib/types'
import { danasBg } from '@/lib/date'
import { eventTypeLabel } from '@/lib/rokovi'
import Modal from './Modal'

// Šta se otvara: prazna forma (po želji za određen dan) ili postojeći događaj.
export type DogadjajCilj =
  | { mode: 'add'; date?: string }
  | { mode: 'edit'; entry: CustomRokEntry }

type Props = {
  predmeti: string[]
  onSave: (entry: CustomRokEntry) => void
  onDelete: (id: string) => void
  onClose: () => void
}

const EVENT_TYPES = ['P', 'U', 'Kolokvijum', 'Ostalo'] as const

function Forma({ cilj, predmeti, onSave, onDelete, onClose }: Props & { cilj: DogadjajCilj }) {
  const existing = cilj.mode === 'edit' ? cilj.entry : null
  const [subject, setSubject] = useState(existing?.subject ?? '')
  const [type, setType] = useState<string>(existing?.type ?? 'P')
  const [date, setDate] = useState(existing?.date ?? (cilj.mode === 'add' ? cilj.date : undefined) ?? danasBg())
  const [start, setStart] = useState(existing?.start ?? '')
  const [end, setEnd] = useState(existing?.end ?? '')
  // Sale su čipovi: zarez ili Enter od otkucanog pravi salu, pa se pravilo
  // vidi iz onoga što se desi umesto iz saveta u placeholderu.
  const [rooms, setRooms] = useState<string[]>(() => [...new Set(existing?.rooms ?? [])])
  const [roomDraft, setRoomDraft] = useState('')
  const sale = (tekst: string) => tekst.split(',').map(r => r.trim()).filter(Boolean)
  // Sve sale, i otkucana koja još nije postala čip (da se ne izgubi na Sačuvaj).
  const sveSale = (draft = roomDraft) => [...new Set([...rooms, ...sale(draft)])]

  function promeniSalu(value: string) {
    // Zarez (i nalepljeno "012, 013") odmah pravi čipove, ostatak ostaje u polju.
    const zarez = value.lastIndexOf(',')
    if (zarez === -1) { setRoomDraft(value); return }
    setRooms(sveSale(value.slice(0, zarez)))
    setRoomDraft(value.slice(zarez + 1).trimStart())
  }

  function potvrdiSalu() {
    if (!roomDraft.trim()) return
    setRooms(sveSale())
    setRoomDraft('')
  }
  const [note, setNote] = useState(existing?.note ?? '')
  const [error, setError] = useState<string | null>(null)

  function handleSave() {
    if (!subject.trim() || !date || !start || !end) {
      setError('Popuni predmet, datum i vreme.')
      return
    }
    onSave({
      id: existing?.id ?? crypto.randomUUID(),
      custom: true,
      ...(existing?.tab && { tab: existing.tab }),
      subject: subject.trim(),
      type,
      date,
      start,
      end,
      rooms: sveSale(),
      note: note.trim(),
    })
  }

  const fieldClass = 'w-full min-w-0 h-9 px-3 rounded-xl border border-white/70 dark:border-white/15 text-sm text-gray-900 dark:text-gray-100 bg-white/70 dark:bg-gray-900/65 focus:outline-none focus:ring-2 focus:ring-[#024c7d] dark:focus:ring-[#60c3ad] placeholder:text-gray-400 dark:placeholder:text-gray-500'
  const labelClass = 'mb-1 block text-xs font-medium text-gray-500 dark:text-gray-400'

  return (
    <>
    <div className="mb-4 flex items-center justify-between">
      <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
        {existing ? 'Izmeni događaj' : 'Dodaj događaj'}
      </h3>
      <button
        onClick={onClose}
        aria-label="Zatvori"
        className="flex h-8 w-8 items-center justify-center rounded-full text-gray-400 transition-colors hover:bg-white/70 hover:text-gray-700 dark:hover:bg-gray-800/70 dark:hover:text-gray-100"
      >
        ✕
      </button>
    </div>

    <div className="space-y-3">
      <div>
        <label className={labelClass}>Predmet</label>
        <input
          type="text"
          value={subject}
          onChange={e => setSubject(e.target.value)}
          list="rok-subjects"
          placeholder="Naziv predmeta"
          className={fieldClass}
        />
        <datalist id="rok-subjects">
          {predmeti.map(s => <option key={s} value={s} />)}
        </datalist>
      </div>

      <div>
        <label className={labelClass}>Tip</label>
        <div className="grid grid-cols-4 gap-1.5">
          {EVENT_TYPES.map(t => (
            <button
              key={t}
              type="button"
              onClick={() => setType(t)}
              className={`py-1.5 rounded-full text-xs font-medium border transition-colors
                ${type === t
                  ? 'bg-[#024c7d] text-white border-[#024c7d] dark:bg-[#60c3ad] dark:text-[#024c7d] dark:border-[#60c3ad]'
                  : 'bg-white/70 text-gray-600 border-[#024c7d]/25 dark:bg-gray-900/55 dark:text-gray-300 dark:border-white/25'}`}
            >
              {eventTypeLabel(t)}
            </button>
          ))}
        </div>
      </div>

      <div className="min-w-0">
        <label className={labelClass}>Datum</label>
        <input type="date" value={date} onChange={e => setDate(e.target.value)} className={fieldClass} />
      </div>

      <div className="grid grid-cols-1 gap-2">
        <div className="min-w-0">
          <label className={labelClass}>Od</label>
          <input type="time" value={start} onChange={e => setStart(e.target.value)} className={fieldClass} />
        </div>
        <div className="min-w-0">
          <label className={labelClass}>Do</label>
          <input type="time" value={end} onChange={e => setEnd(e.target.value)} className={fieldClass} />
        </div>
      </div>

      <div>
        <label htmlFor="sala" className={labelClass}>Sala</label>
        <div
          className="flex min-h-9 w-full min-w-0 flex-wrap items-center gap-1.5 rounded-xl border border-white/70 bg-white/70 px-2 py-1
                     focus-within:ring-2 focus-within:ring-[#024c7d] dark:border-white/15 dark:bg-gray-900/65 dark:focus-within:ring-[#60c3ad]"
        >
          {rooms.map(r => (
            <span key={r} className="inline-flex items-center gap-0.5 rounded-full bg-[#024c7d]/8 py-0.5 pr-0.5 pl-2.5 text-xs font-medium text-[#024c7d] dark:bg-[#60c3ad]/12 dark:text-[#60c3ad]">
              {r}
              <button
                type="button"
                onClick={() => setRooms(rooms.filter(x => x !== r))}
                aria-label={`Ukloni salu ${r}`}
                className="flex h-5 w-5 items-center justify-center rounded-full text-[10px] leading-none hover:bg-[#024c7d]/12 dark:hover:bg-white/10"
              >
                ✕
              </button>
            </span>
          ))}
          <input
            id="sala"
            type="text"
            value={roomDraft}
            onChange={e => promeniSalu(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') { e.preventDefault(); potvrdiSalu() }
              else if (e.key === 'Backspace' && !roomDraft && rooms.length) setRooms(rooms.slice(0, -1))
            }}
            onBlur={potvrdiSalu}
            enterKeyHint="done"
            placeholder={rooms.length ? '' : 'npr. 012'}
            className="h-7 min-w-16 flex-1 bg-transparent px-1 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none dark:text-gray-100 dark:placeholder:text-gray-500"
          />
        </div>
      </div>

      <div>
        <label className={labelClass}>Napomena (opciono)</label>
        <input
          type="text"
          value={note}
          onChange={e => setNote(e.target.value)}
          placeholder="npr. dogovoreno mejlom sa profesorom"
          className={fieldClass}
        />
      </div>
    </div>

    {error && <p className="mt-3 text-xs text-red-500">{error}</p>}

    <div className="mt-5 space-y-2">
      <button
        onClick={handleSave}
        className="btn-lift w-full rounded-xl bg-[#024c7d] py-2.5 text-sm font-medium text-white hover:bg-[#013d6a] dark:bg-[#60c3ad] dark:text-[#024c7d] dark:hover:bg-[#4db3a0]"
      >
        Sačuvaj
      </button>
      {existing && (
        <button
          onClick={() => onDelete(existing.id)}
          className="w-full rounded-xl py-2.5 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
        >
          Obriši
        </button>
      )}
    </div>
    </>
  )
}

// Popup za događaj koji student sam dodaje u rokove (Rokovi i Izmena). `key`
// se menja po cilju (koji događaj / koji datum), pa React montira svežu formu
// umesto da se polja ručno usklađuju kad se cilj promeni.
export default function DogadjajForma({ cilj, ...props }: Props & { cilj: DogadjajCilj | null }) {
  return (
    <Modal
      open={!!cilj}
      onClose={props.onClose}
      overlayClassName="z-100 flex items-end justify-center bg-black/40 px-4 py-6 backdrop-blur-sm sm:items-center"
      className="liquid-glass w-full max-w-sm max-h-full overflow-y-auto rounded-2xl p-5 ring-1 ring-[#024c7d]/15 dark:ring-white/15"
    >
      {cilj && (
        <Forma key={cilj.mode === 'edit' ? cilj.entry.id : `add-${cilj.date ?? ''}`} cilj={cilj} {...props} />
      )}
    </Modal>
  )
}
