'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Activity, Clock3, CreditCard, LayoutDashboard, Settings2 } from 'lucide-react'
import { SignOutButton } from '@/components/sign-out-button'

const navigation = [
  { href: '/account', label: 'Overview', icon: LayoutDashboard },
  { href: '/account/history', label: 'Watch history', icon: Clock3 },
  { href: '/account/subscription', label: 'Subscription', icon: CreditCard },
  { href: '/account/settings', label: 'Account settings', icon: Settings2 },
]

export function AccountShell({ children, name, email }: { children: ReactNode; name: string; email: string }) {
  const pathname = usePathname()
  return <div className="admin-root account-root">
    <header className="admin-header">
      <Link href="/" className="brand" aria-label="Frame home"><span className="brand-mark"><Activity size={17} /></span><span>Frame</span></Link>
      <div className="admin-header-right"><span className="admin-user">{name || email}</span><SignOutButton /></div>
    </header>
    <div className="admin-workspace">
      <aside className="admin-sidebar" aria-label="Account navigation">
        <p className="admin-nav-label">YOUR FRAME</p>
        <nav className="admin-nav">{navigation.map(({ href, label, icon: Icon }) => {
          const active = href === '/account' ? pathname === href : pathname === href || pathname.startsWith(`${href}/`)
          return <Link key={href} href={href} className={`admin-nav-link${active ? ' active' : ''}`} aria-current={active ? 'page' : undefined}><Icon size={18} /><span>{label}</span></Link>
        })}</nav>
        <div className="admin-sidebar-footer"><span className="status-dot" />Member account</div>
      </aside>
      <main className="admin-main">{children}</main>
    </div>
  </div>
}
