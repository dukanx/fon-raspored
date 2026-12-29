// Kakav je ovo uređaj i da li je aplikacija otvorena kao instalirana.
// Odvojeno od lib/push.ts jer ga koristi i brojanje (lib/statistika.ts).

// Instalirana PWA (home screen). iOS Safari koristi navigator.standalone.
export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  )
}

export function isIOS(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent
  const maxTouch = navigator.maxTouchPoints ?? 0
  const iosUA = /iPad|iPhone|iPod/.test(ua)
  // Neki Chrome na Mac-u (pogotovo Apple Silicon) vraća maxTouchPoints > 1 iako
  // nema ekran na dodir - trackpad ima "fine" pointer, pravi iPad "coarse".
  const coarsePointer = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches
  const ipadOS = navigator.platform === 'MacIntel' && maxTouch > 1 && coarsePointer
  return (iosUA || ipadOS) && maxTouch > 0
}

export function isAndroid(): boolean {
  return typeof navigator !== 'undefined' && /Android/.test(navigator.userAgent)
}
