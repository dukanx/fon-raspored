'use client'

import { AnimatePresence, motion } from 'motion/react'

// Mali meni ispod dugmeta (FON strane, filter na Rokovima). Roditelj je
// `relative`; klik van menija ga zatvara. Raste iz ugla kod dugmeta, a nestaje
// brže nego što se pojavi.
export default function Popover({ open, onClose, children }: {
  open: boolean
  onClose: () => void
  children: React.ReactNode
}) {
  return (
    <>
      {open && <div className="fixed inset-0 z-40" onClick={onClose} />}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.1 } }}
            transition={{ duration: 0.18, ease: [0.2, 0.7, 0.2, 1] }}
            className="absolute right-0 top-full z-50 mt-2 min-w-52 origin-top-right rounded-xl bg-white/95 p-1 shadow-lg ring-1 ring-black/5 backdrop-blur-xl dark:bg-gray-900/95 dark:ring-white/10"
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

export const POPOVER_STAVKA =
  'flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm text-gray-800 transition-colors hover:bg-gray-100 dark:text-gray-100 dark:hover:bg-gray-800'
