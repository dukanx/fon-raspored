'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { GLAVNI_TABOVI, IZMENA } from './Navigacija'
import Staklo from './Staklo'

const STAVKE = [...GLAVNI_TABOVI, IZMENA]
const IZABRANO = 'text-[#024c7d] dark:text-[#60c3ad]'
const OBICNO = 'text-gray-500 dark:text-gray-400'

export default function BottomNav() {
  const pathname = usePathname()
  const router = useRouter()
  const [isCompact, setIsCompact] = useState(false)
  const lastScrollY = useRef(0)
  // Samo proba: /proba?sporo=8 uspori i donji meni.
  const [sporo, setSporo] = useState(1)
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setSporo(Number(sessionStorage.getItem('proba_sporo')) || 1) }, [])

  useEffect(() => {
    lastScrollY.current = window.scrollY

    const handleScroll = () => {
      const currentScrollY = window.scrollY
      const delta = currentScrollY - lastScrollY.current
      const scrollingElement = document.scrollingElement ?? document.documentElement
      const maxScrollY = scrollingElement.scrollHeight - window.innerHeight
      const isNearBottom = maxScrollY - currentScrollY < 96
      const wasNearBottom = maxScrollY - lastScrollY.current < 96

      if (currentScrollY < 24) {
        setIsCompact(false)
        lastScrollY.current = currentScrollY
      } else if (delta < 0 && isNearBottom && wasNearBottom) {
        lastScrollY.current = currentScrollY
      } else if (Math.abs(delta) > 6) {
        setIsCompact(delta > 0)
        lastScrollY.current = currentScrollY
      }
    }

    window.addEventListener('scroll', handleScroll, { passive: true })

    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  // Klik na tab na kome si vraća na vrh strane.
  const idi = (href: string) =>
    pathname === href ? window.scrollTo({ top: 0, behavior: 'smooth' }) : router.push(href)

  const izabran = Math.max(0, STAVKE.findIndex(s => s.href === pathname))

  // Ista mera za prava dugmad i za nacrtane natpise, pa se poklapaju i dok se
  // meni skuplja. Krug je visok koliko i traka (59px, a 40px skupljena).
  const raspored = `mx-auto flex items-center transition-all duration-300 ${isCompact ? 'max-w-[16.5rem] gap-4' : 'max-w-[21rem] gap-6'}`
  const traka = `flex flex-1 items-stretch transition-all duration-300 ${isCompact ? 'gap-0.5 rounded-[1.65rem] px-1.5 py-1.5' : 'gap-1 rounded-[1.75rem] px-1.5 py-1.5'}`
  const tab = `flex flex-1 flex-col items-center rounded-[1.5625rem] transition-all duration-300 ${isCompact ? 'px-1.5 py-1' : 'px-2 py-1'}`
  const krug = `relative flex shrink-0 items-center justify-center rounded-full transition-all duration-300 ${isCompact ? 'h-[40px] w-[40px]' : 'h-[59px] w-[59px]'}`
  const ikona = `transition-all duration-300 ${isCompact ? 'h-[18px] w-[18px]' : 'h-5 w-5'}`
  const natpis = (t: (typeof GLAVNI_TABOVI)[number], izabrano: boolean) => (
    <>
      <t.Icon className={ikona} />
      <span className={`overflow-hidden text-[10px] transition-all ${izabrano ? 'font-semibold' : 'font-medium'} duration-300 ${isCompact ? 'max-h-0 opacity-0' : 'mt-0.5 max-h-4 opacity-100'}`}>
        {t.short}
      </span>
    </>
  )

  // U instaliranoj aplikaciji (standalone) viewport-fit=cover daje pun
  // safe-area-inset-bottom (~34px na iPhone-u), pa bi navbar lebdeo visoko
  // iznad home indikatora. Tamo ulazi delom u tu zonu, kao sistemski tab bar;
  // max() čuva isti razmak na uređajima bez home indikatora (inset 0).
  return (
    <nav
      className={`pointer-events-none fixed inset-x-0 bottom-0 z-40 transition-[padding] duration-300 sm:hidden ${
        isCompact
          ? 'px-12 pb-[calc(env(safe-area-inset-bottom)+0.35rem)] [@media(display-mode:standalone)]:pb-[max(0.35rem,env(safe-area-inset-bottom)_-_1rem)]'
          : 'px-3.5 pb-[calc(env(safe-area-inset-bottom)+0.575rem)] [@media(display-mode:standalone)]:pb-[max(0.575rem,env(safe-area-inset-bottom)_-_0.75rem)]'
      }`}
    >
      {/* Pilula ide i preko razmaka do kruga, pa su traka i krug u istom Staklu. */}
      <Staklo
        className={raspored}
        usporenje={sporo}
        izabran={izabran}
        onIzbor={i => idi(STAVKE[i].href)}
        podlogaKlasa={`transition-colors duration-300 ${pathname === IZMENA.href ? 'bg-[#024c7d]/20 dark:bg-[#60c3ad]/25' : 'bg-[#024c7d]/10 dark:bg-[#60c3ad]/15'}`}
        rast={{ sirina: 16, visina: 14 }}
        dugmad={(spremno, izaberi) => (
          <>
            <div className={`liquid-glass liquid-glass-nav pointer-events-auto touch-pan-y ${traka}`}>
              {GLAVNI_TABOVI.map((t, i) => (
                <button
                  key={t.key}
                  data-opcija=""
                  onClick={() => izaberi(i)}
                  aria-current={pathname === t.href ? 'page' : undefined}
                  className={`no-hover-lift relative ${tab} ${i === izabran ? IZABRANO : OBICNO} ${!spremno && i === izabran ? 'bg-[#024c7d]/10 dark:bg-[#60c3ad]/15' : ''}`}
                >
                  <span className={`flex flex-col items-center ${spremno ? 'opacity-0' : ''}`}>{natpis(t, i === izabran)}</span>
                </button>
              ))}
            </div>
            {/* Izmena je sporedna: odvojeno okruglo dugme, bez natpisa. */}
            <div className={`liquid-glass liquid-glass-nav pointer-events-auto touch-pan-y ${krug}`}>
              <span data-opcija="" className="absolute inset-1.5" />
              <button
                onClick={() => izaberi(2)}
                aria-label={IZMENA.short}
                aria-current={izabran === 2 ? 'page' : undefined}
                className={`no-hover-lift absolute inset-0 flex items-center justify-center rounded-full ${izabran === 2 ? IZABRANO : OBICNO}`}
              >
                <IZMENA.Icon className={`${ikona} ${spremno ? 'opacity-0' : ''}`} />
              </button>
            </div>
          </>
        )}
        natpisi={(izabrano, pritisnuto) => (
          <div className={`absolute inset-0 ${raspored} ${izabrano ? IZABRANO : OBICNO}`}>
            <div className={`border border-transparent ${traka}`}>
              {GLAVNI_TABOVI.map((t, i) => (
                <span key={t.key} className={`${tab} ${pritisnuto === i ? 'opacity-50' : ''}`}>
                  <span className="flex flex-col items-center">{natpis(t, izabrano)}</span>
                </span>
              ))}
            </div>
            <div className={`${krug} ${pritisnuto === 2 ? 'opacity-50' : ''}`}><IZMENA.Icon className={ikona} /></div>
          </div>
        )}
      />
    </nav>
  )
}
