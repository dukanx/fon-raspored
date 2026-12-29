'use client'

import { useEffect, useState } from 'react'
import { AnimatePresence } from 'motion/react'
import { session } from '@/lib/storage'
import { ponudaSad, turCeka, type EkranPonude, type Ponuda } from '@/lib/ponudaNotifikacija'
import AppTour from './AppTour'
import { usePonudaSlajd } from './usePonudaSlajd'

// Ponuda za notifikacije kao zaseban prozor, za one koji su tur već prošli: prvi
// put bilo gde, a posle "Možda kasnije" na Rokovima (v. lib/ponudaNotifikacija).
// Nov student istu ponudu dobije na kraju tura, pa ovaj prozor tada ćuti.
//
// Strana ga montira kad su joj podaci učitani i kad zna da ne ide neki drugi
// prozor. Odluka pada jednom po montiranju.
export default function NotificationIntro({ ekran }: { ekran: EkranPonude }) {
  const [ponuda, setPonuda] = useState<Ponuda | null>(null)
  const slajd = usePonudaSlajd(ponuda)

  useEffect(() => {
    if (turCeka(session.group.get() ?? '')) return
    let otkazano = false
    // Malo zakašnjenje, da se prvo vidi strana, isto kao kod tura.
    const t = setTimeout(async () => {
      const p = await ponudaSad(ekran)
      if (!otkazano) setPonuda(p)
    }, 700)
    return () => { otkazano = true; clearTimeout(t) }
  }, [ekran])

  return (
    <AnimatePresence>
      {slajd && <AppTour slides={[slajd]} onClose={() => setPonuda(null)} />}
    </AnimatePresence>
  )
}
