'use client'

import Script from 'next/script'
import { usePathname } from 'next/navigation'

const JUICYADS_POPUNDER_SRC =
  'https://js.juicyads.com/jp.php?c=447403x2u2a4u4r2p2f413d464&u=https%3A%2F%2Fwww.juicyads.rocks'

export function JuicyAdsPopunder() {
  const pathname = usePathname()
  if (pathname.startsWith('/admin')) return null
  return (
    <Script
      id="juicyads-popunder-v3"
      src={JUICYADS_POPUNDER_SRC}
      strategy="afterInteractive"
    />
  )
}
