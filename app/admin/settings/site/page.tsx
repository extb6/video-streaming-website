import { AdminPlatformSettings } from '@/components/admin-platform-settings'

export default function AdminSiteSettingsPage() {
  return <div className="admin-page">
    <div className="admin-page-heading"><div><span className="section-kicker">CONFIGURATION</span><h1>Site & catalog</h1><p>Shape your public identity and the way viewers browse videos.</p></div></div>
    <AdminPlatformSettings section="site" />
  </div>
}
