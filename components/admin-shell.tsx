'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Activity, Clapperboard, CreditCard, LayoutDashboard, Megaphone, Settings2, Upload, Users } from 'lucide-react'
import { SignOutButton } from '@/components/sign-out-button'

const navigation = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard },
  { href: '/admin/videos', label: 'Videos', icon: Clapperboard },
  { href: '/admin/users', label: 'Members', icon: Users },
  { href: '/admin/ads', label: 'Ads', icon: Megaphone },
  { href: '/admin/payments', label: 'Payments', icon: CreditCard },
  { href: '/admin/settings', label: 'Settings', icon: Settings2 },
  { href: '/admin/upload', label: 'Upload', icon: Upload },
]

export function AdminShell({ children, name, userId }: { children: React.ReactNode; name: string; userId: string }) {
  const pathname = usePathname()
  return <div className="admin-root">
    <header className="admin-header">
      <Link href="/" className="brand" aria-label="Frame home"><span className="brand-mark"><Activity size={17} /></span><span>Frame</span></Link>
      <div className="admin-header-right"><span className="admin-user">{name || userId}</span><SignOutButton /></div>
    </header>
    <div className="admin-workspace">
      <aside className="admin-sidebar" aria-label="Admin navigation">
        <p className="admin-nav-label">STUDIO</p>
        <nav className="admin-nav">{navigation.map(({ href, label, icon: Icon }) => {
          const active = href === '/admin' ? pathname === href : pathname === href || pathname.startsWith(`${href}/`)
          return <Link key={href} href={href} className={`admin-nav-link${active ? ' active' : ''}`} aria-current={active ? 'page' : undefined}><Icon size={18} /><span>{label}</span></Link>
        })}</nav>
        <div className="admin-sidebar-footer"><span className="status-dot" />Connected to Frame</div>
      </aside>
      <main className="admin-main">{children}</main>
    </div>
  </div>
}
