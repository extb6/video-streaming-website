import Link from 'next/link'
import { Bell, Building2, Globe2, Mail, Tags, ArrowUpRight } from 'lucide-react'

const settingsPages = [
  { href: '/admin/settings/site', label: 'Site & catalog', description: 'Brand identity, support details, and catalog layout.', icon: Building2 },
  { href: '/admin/settings/seo', label: 'SEO & sharing', description: 'Search snippets, canonical URL, and social share cards.', icon: Globe2 },
  { href: '/admin/settings/email', label: 'Email delivery', description: 'SMTP delivery, sender identity, and test messages.', icon: Mail },
  { href: '/admin/settings/notifications', label: 'Notifications', description: 'Delivery channels and event message templates.', icon: Bell },
  { href: '/admin/settings/categories', label: 'Video categories', description: 'Manage the topics used in browse and upload.', icon: Tags },
]

export default function AdminSettingsPage() {
  return <div className="admin-page">
    <div className="admin-page-heading"><div><span className="section-kicker">CONTROL ROOM</span><h1>Settings</h1><p>Choose a workspace to configure. Each area keeps related controls together.</p></div></div>
    <nav className="admin-settings-cards" aria-label="Settings pages">
      {settingsPages.map(({ href, label, description, icon: Icon }) => <Link className="admin-settings-card" href={href} key={href}>
        <span className="admin-settings-card-icon"><Icon size={20} /></span>
        <span className="admin-settings-card-copy"><strong>{label}</strong><span>{description}</span></span>
        <ArrowUpRight size={18} aria-hidden="true" />
      </Link>)}
    </nav>
  </div>
}
