'use client'

import { motion } from 'motion/react'

// Red (ili grupa redova) koji se pri uklanjanju skupi i izbledi, pa se ostali
// glatko pomere na mesto umesto da skoče. Roditelj je
// `<AnimatePresence initial={false}>`, a razmak ispod ide kao padding u red, da
// se i on skupi.
export default function SklopiviRed({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.22, ease: [0.2, 0.7, 0.2, 1] }}
      className="overflow-hidden"
    >
      {children}
    </motion.div>
  )
}
