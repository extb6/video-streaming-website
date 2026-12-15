'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Activity, BadgeCheck, ChevronDown, Clock3, CreditCard, LayoutDashboard, Settings2, Menu, X, Wallet } from 'lucide-react'
import { SignOutButton } from '@/components/sign-out-button'
import { AnnouncementFeed } from '@/components/announcement-feed'
import { UserAvatar } from '@/components/user-avatar'
import type { Announcement } from '@/lib/announcement-types'
import { useState } from 'react'

const navigation = [
  { href: '/account', label: 'Overview', icon: LayoutDashboard },
  { href: '/account/history', label: 'Watch history', icon: Clock3 },
  { href: '/account/subscription', label: 'Subscription', icon: CreditCard },
  { href: '/account/fund', label: 'Fund account', icon: Wallet },
  { href: '/account/settings', label: 'Account settings', icon: Settings2 },
  { href: '/account/creator', label: 'Publisher access', icon: BadgeCheck },
]

export function AccountShell({ children, name, email, imageUrl, announcements, projectName, logoUrl, isPublisher, isPremium }: { children: ReactNode; name: string; email: string; imageUrl: string | null; announcements: Announcement[]; projectName: string; logoUrl: string | null; isPublisher: boolean; isPremium: boolean }) {
  const pathname = usePathname()
  const [menuOpen, setMenuOpen] = useState(false)
  return <div className="admin-root account-root">
    <header className="admin-header">
      <Link href="/" className="brand" aria-label={`${projectName} home`}>{logoUrl ? <img className="brand-logo" src={logoUrl} alt="" /> : <span className="brand-mark"><Activity size={17} /></span>}<span>{projectName}</span></Link>
      <div className="admin-header-right"><details className="account-profile-menu"><summary aria-label="Open profile and account settings"><UserAvatar imageUrl={imageUrl} name={name || email} className="dashboard-header-avatar" /><span className="account-profile-menu-name">{name || email}</span><ChevronDown size={15} /></summary><div className="account-profile-menu-panel"><div className="account-profile-menu-identity"><strong>{name || email}</strong><small>{email}</small><div className="account-profile-badges">{isPublisher && <span className="account-role-badge publisher">Publisher</span>}{isPremium && <span className="account-role-badge premium">Premium</span>}{!isPublisher && !isPremium && <span className="account-role-badge">Member</span>}</div></div><nav aria-label="Profile account pages">{navigation.map(({ href, label, icon: Icon }) => <Link key={href} href={href} onClick={() => setMenuOpen(false)}><Icon size={16} />{label}</Link>)}</nav><SignOutButton className="account-profile-menu-signout" /></div></details><button className="icon-button dashboard-menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-label={menuOpen ? 'Close account menu' : 'Open account menu'} aria-expanded={menuOpen}><span className="sr-only">{menuOpen ? 'Close account menu' : 'Open account menu'}</span>{menuOpen ? <X size={20} /> : <Menu size={20} />}</button></div>
    </header>
    <div className="admin-workspace">
      <aside className={`admin-sidebar${menuOpen ? ' dashboard-nav-open' : ''}`} aria-label="Account navigation">
        <p className="admin-nav-label">YOUR CURSORY ACCOUNT</p>
        <nav className="admin-nav">{navigation.map(({ href, label, icon: Icon }) => {
          const active = href === '/account' ? pathname === href : pathname === href || pathname.startsWith(`${href}/`)
          return <Link key={href} href={href} className={`admin-nav-link${active ? ' active' : ''}`} aria-current={active ? 'page' : undefined} onClick={() => setMenuOpen(false)}><Icon size={18} /><span>{label}</span></Link>
        })}</nav>
        <div className="admin-sidebar-footer"><span className="status-dot" />{projectName} member account</div>
      </aside>
      <main className="admin-main"><AnnouncementFeed initialAnnouncements={announcements} surface="dashboard" />{children}</main>
    </div>
  </div>
}
