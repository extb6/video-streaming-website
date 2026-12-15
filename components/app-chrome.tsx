'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Bell, Clock3, Compass, CreditCard, Home, LayoutDashboard, Play, Settings2, Upload, Users, Clapperboard } from 'lucide-react'

const visitorLinks = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/#videos', label: 'Explore', icon: Compass },
  { href: '/shorts', label: 'Shorts', icon: Play },
  { href: '/account', label: 'Account', icon: LayoutDashboard },
]

const accountLinks = [
  { href: '/account', label: 'Overview', icon: LayoutDashboard },
  { href: '/account/history', label: 'History', icon: Clock3 },
  { href: '/account/subscription', label: 'Plans', icon: CreditCard },
  { href: '/account#notifications', label: 'Alerts', icon: Bell },
  { href: '/account/settings', label: 'Settings', icon: Settings2 },
]

const adminLinks = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard },
  { href: '/admin/videos', label: 'Videos', icon: Clapperboard },
  { href: '/admin/users', label: 'Members', icon: Users },
  { href: '/admin/upload', label: 'Upload', icon: Upload },
]

export function AppChrome() {
  const pathname = usePathname()
  const [loading, setLoading] = useState(true)
  const isAdmin = pathname.startsWith('/admin')
  const isAccount = pathname.startsWith('/account')
  const links = isAdmin ? adminLinks : isAccount ? accountLinks : visitorLinks

  useEffect(() => {
    setLoading(true)
    const timer = window.setTimeout(() => setLoading(false), 260)
    return () => window.clearTimeout(timer)
  }, [pathname])

  return <>
    <div className={`page-preloader${loading ? '' : ' page-preloader-hidden'}`} role="status" aria-label="Loading page" aria-hidden={!loading}>
      <img src="/icon.svg" alt="" />
      <span className="sr-only">Loading</span>
    </div>
    <nav className="mobile-bottom-nav" aria-label={isAdmin ? 'Admin mobile navigation' : isAccount ? 'Account mobile navigation' : 'Mobile navigation'}>
      {links.map(({ href, label, icon: Icon }) => {
        const active = href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`)
        return <Link key={href} href={href} className={`mobile-bottom-nav-link${active ? ' active' : ''}`} aria-current={active ? 'page' : undefined}>
          <Icon size={19} aria-hidden="true" />
          <span>{label}</span>
        </Link>
      })}
    </nav>
    {!isAdmin && <footer className="policy-footer">
      <span>© {new Date().getFullYear()} cursory.click. All rights reserved.</span>
      <span className="policy-footer-links"><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></span>
    </footer>}
  </>
}
