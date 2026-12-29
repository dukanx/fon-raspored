'use client'
import { useLayoutEffect, useState, type ComponentProps } from 'react'
import { motion } from 'motion/react'
import StakleniPrekidac from '../StakleniPrekidac'

export default function Prekidac<T extends string>(p: ComponentProps<typeof StakleniPrekidac<T>>) {
  const [staro, setStaro] = useState(false)
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useLayoutEffect(() => { setStaro(sessionStorage.getItem('proba_staro') === '1') }, [])
  if (!staro) return <StakleniPrekidac {...p} />
  return (
    <div className="liquid-glass inline-flex rounded-full p-1">
      {p.opcije.map(({ v, label, Icon }) => (
        <button key={v} onClick={() => p.onIzbor(v)}
          className={`no-hover-lift relative inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors
            ${p.vrednost === v ? 'text-[#024c7d] dark:text-[#60c3ad]' : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'}`}>
          {p.vrednost === v && (
            <motion.span layoutId={p.naziv} transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              className="absolute inset-0 rounded-full bg-white shadow-sm dark:bg-gray-700" />
          )}
          <Icon className="relative h-4 w-4" /><span className="relative">{label}</span>
        </button>
      ))}
    </div>
  )
}
