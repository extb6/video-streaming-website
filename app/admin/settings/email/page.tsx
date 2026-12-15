import { AdminPlatformSettings } from '@/components/admin-platform-settings'

export default function AdminEmailSettingsPage() {
  return <div className="admin-page">
    <div className="admin-page-heading"><div><span className="section-kicker">DELIVERY</span><h1>Email delivery</h1><p>Configure SMTP credentials and verify delivery with a test message.</p></div></div>
    <AdminPlatformSettings section="email" />
  </div>
}
