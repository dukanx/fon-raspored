'use client'

import { useCallback, useRef, useState } from 'react'
import { enablePush } from '@/lib/push'
import { useInstalacija } from '@/lib/install'
import { zapamtiPonudu, type Ponuda } from '@/lib/ponudaNotifikacija'
import { zabeleziRadnju } from '@/lib/statistikaEkrana'
import type { TourFeature, TourSlide } from './AppTour'
import { IconAddToHome, IconBell, IconCalendar, IconClock, IconExternal, IconList, IconPodeliIPhone, IconWeek } from './Ikone'

const RAZLOZI: TourFeature[] = [
  { icon: IconClock, title: 'Prijava ispita', desc: 'Podsetnik prvog i poslednjeg dana prijave.' },
  { icon: IconCalendar, title: 'Novi rokovi', desc: 'Čim FON objavi ispite ili kolokvijume.' },
  { icon: IconWeek, title: 'Izmena rasporeda', desc: 'Samo kad se promeni tvoj predmet.' },
]

// Uputstvo kad browser ne ume da instalira na dugme. Ugrađeni browser
// (Instagram, Facebook...) ne ume nikako, pa prvo treba izaći iz njega.
function koraci(ios: boolean, ugradjen: boolean): TourFeature[] {
  const izadji: TourFeature = ios
    ? { icon: IconExternal, title: 'Otvori u Safariju', desc: 'Ovaj browser ne ume da je doda. Dodirni ⋯, pa „Otvori u Safariju“.' }
    : { icon: IconExternal, title: 'Otvori u browseru', desc: 'Odavde ne može da se doda. Dodirni ⋮, pa „Otvori u browseru“.' }
  const dodaj: TourFeature[] = ios
    ? [
        { icon: IconPodeliIPhone, title: 'Dodirni „Podeli“', desc: 'Kvadrat sa strelicom nagore. Ako ga ne vidiš, prvo dodirni ⋯.' },
        { icon: IconAddToHome, title: 'Izaberi „Na početni ekran“', desc: 'Na engleskom „Add to Home Screen“.' },
      ]
    : [
        { icon: IconList, title: 'Otvori meni ⋮', desc: 'U uglu browsera.' },
        { icon: IconAddToHome, title: 'Izaberi „Instaliraj aplikaciju“', desc: 'Ili „Dodaj na početni ekran“.' },
      ]
  // iPhone drži podatke aplikacije odvojeno od Safarija, pa izbor ne prelazi.
  const otvori: TourFeature = {
    icon: IconBell,
    title: 'Otvori aplikaciju odatle',
    desc: ios ? 'Izaberi predmete još jednom i uključi notifikacije.' : 'Tu te pitamo za notifikacije.',
  }
  return [...(ugradjen ? [izadji] : []), ...dodaj, otvori].map((k, i) => ({ ...k, title: `${i + 1}. ${k.title}` }))
}

// Slajd koji nudi notifikacije, a telefonu u browseru početni ekran. Isti u turu
// (Raspored) i kad ide sam (NotificationIntro). U instaliranoj aplikaciji je
// `important`: iPhone tamo pušta tur ispočetka, pa ga mnogi preskoče, a ovo je
// jedino mesto gde pitanje može da uspe. U browseru "Preskoči" zatvara i njega, da
// prvi ulazak ne bude nametljiv.
export function usePonudaSlajd(vrsta: Ponuda | null): TourSlide | null {
  const [radi, setRadi] = useState(false)
  const [greska, setGreska] = useState<string | null>(null)
  const inst = useInstalacija()
  const vidjena = useRef(false)

  // Tačkice u turu mogu da vrate na isti slajd, pa se broji samo prvi put.
  const onVidjen = useCallback(() => {
    if (vidjena.current) return
    vidjena.current = true
    zapamtiPonudu()
    zabeleziRadnju(vrsta === 'instaliraj' ? 'ponuda-instalacija' : 'ponuda-notifikacija')
  }, [vrsta])

  if (!vrsta) return null

  if (vrsta === 'instaliraj') {
    const ios = inst.platforma === 'ios'
    const osnova = {
      key: 'notifikacije',
      icon: IconAddToHome,
      title: 'Dodaj na početni ekran',
      desc: ios
        ? 'Samo odatle ti stižu podsetnik za prijavu ispita i novi rokovi.'
        : 'Tu uključuješ podsetnik za prijavu ispita i nove rokove.',
      onVidjen,
    }
    // Android sa sistemskim prozorom: jedno dugme, bez uputstva.
    if (inst.mozeOdmah && !inst.ugradjenBrowser) {
      return {
        ...osnova,
        features: RAZLOZI,
        primaryLabel: 'Instaliraj',
        onPrimary: async dalje => { await inst.instaliraj(); dalje() },
        secondaryLabel: 'Možda kasnije',
      }
    }
    return { ...osnova, features: koraci(ios, inst.ugradjenBrowser), primaryLabel: 'Razumem' }
  }

  return {
    key: 'notifikacije',
    icon: IconBell,
    title: 'Uključi notifikacije',
    desc: 'Da ti prijava ispita ne promakne.',
    features: RAZLOZI,
    greska,
    radi,
    primaryLabel: radi ? 'Uključivanje…' : 'Uključi notifikacije',
    onPrimary: async dalje => {
      setRadi(true)
      setGreska(null)
      const res = await enablePush()
      setRadi(false)
      if (!res.ok) return setGreska(res.error)
      zabeleziRadnju('ponuda-notifikacija-da')
      dalje()
    },
    secondaryLabel: 'Možda kasnije',
    important: true,
    onVidjen,
  }
}
