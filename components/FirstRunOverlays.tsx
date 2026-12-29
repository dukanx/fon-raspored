'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { osveziPodatkePretplate } from '@/lib/push'

// TODO(tutorial): Tutorial.tsx (story-carousel walkthrough) je izgrađen ali
// namerno ISKLJUČEN - slike unutar slajda (flex-1 + object-contain) su
// ispale minijaturne/kvadratne na iPhone 14 Pro PWA umesto da lepo popune
// prostor. Probano i odbačeno: fiksni aspect-ratio (3/5 seklo popup odozgo,
// 4/5 i 2/3 sekli dno slike), flex-1+min-h floor (slika mala, centrirana u
// kvadratu). Sledeći pokušaj bi verovatno trebalo da meri stvarni dostupan
// prostor (ResizeObserver / JS) umesto da se oslanja na CSS aspect-ratio ili
// flex da sam nađe pravu visinu - ili potpuno drugačiji layout (npr. slika
// kao pozadina cele kartice sa tekstom preko, umesto slike u posebnom boxu).
// Kod (SLIDES, screenshot-ovi u public/tutorial/) ostaje netaknut za kasnije,
// samo se ne montira. Ponudu za notifikacije montiraju Raspored i Rokovi
// (NotificationIntro), jer samo oni znaju da li ide neki drugi prozor.
//
// import Tutorial from './Tutorial'

export default function FirstRunOverlays() {
  const pathname = usePathname()

  // Montira se na svakom tabu, pa je ovo jedno mesto za sve: backend dobije
  // grupu, predmete i dodate termine pretplate. Ponovo na svaki prelaz taba,
  // jer se predmeti i termini menjaju u Izmeni; šalje se samo kad se promene.
  useEffect(() => {
    osveziPodatkePretplate()
  }, [pathname])

  return null
}
