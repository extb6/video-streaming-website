'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Activity, BadgeCheck, Clapperboard, CreditCard, LayoutDashboard, Megaphone, Settings2, Upload, Users, Menu, X } from 'lucide-react'
import { SignOutButton } from '@/components/sign-out-button'
import { useState } from 'react'

const navigation = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard },
  { href: '/admin/videos', label: 'Videos', icon: Clapperboard },
  { href: '/admin/users', label: 'Members', icon: Users },
  { href: '/admin/creators', label: 'Creator approvals', icon: BadgeCheck },
  { href: '/admin/ads', label: 'Ads', icon: Megaphone },
  { href: '/admin/payments', label: 'Payments', icon: CreditCard },
  { href: '/admin/settings', label: 'Settings', icon: Settings2 },
  { href: '/admin/upload', label: 'Upload', icon: Upload },
]

export function AdminShell({ children, name, userId, projectName, logoUrl }: { children: React.ReactNode; name: string; userId: string; projectName: string; logoUrl: string | null }) {
  const pathname = usePathname()
  const [menuOpen, setMenuOpen] = useState(false)
  return <div className="admin-root">
    <header className="admin-header">
      <Link href="/" className="brand" aria-label={`${projectName} home`}>{logoUrl ? <img className="brand-logo" src={logoUrl} alt="" /> : <span className="brand-mark"><Activity size={17} /></span>}<span>{projectName}</span></Link>
      <div className="admin-header-right"><span className="admin-user">{name || userId}</span><SignOutButton /><button className="icon-button dashboard-menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-label={menuOpen ? 'Close admin menu' : 'Open admin menu'} aria-expanded={menuOpen}><span className="sr-only">{menuOpen ? 'Close admin menu' : 'Open admin menu'}</span>{menuOpen ? <X size={20} /> : <Menu size={20} />}</button></div>
    </header>
    <div className="admin-workspace">
      <aside className={`admin-sidebar${menuOpen ? ' dashboard-nav-open' : ''}`} aria-label="Admin navigation">
        <p className="admin-nav-label">STUDIO</p>
        <nav className="admin-nav">{navigation.map(({ href, label, icon: Icon }) => {
          const active = href === '/admin' ? pathname === href : pathname === href || pathname.startsWith(`${href}/`)
          return <Link key={href} href={href} className={`admin-nav-link${active ? ' active' : ''}`} aria-current={active ? 'page' : undefined} onClick={() => setMenuOpen(false)}><Icon size={18} /><span>{label}</span></Link>
        })}</nav>
        <div className="admin-sidebar-footer"><span className="status-dot" />Connected to {projectName}</div>
      </aside>
      <main className="admin-main">{children}</main>
    </div>
  </div>
}
