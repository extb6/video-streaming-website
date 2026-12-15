import { AdminSeoSettings } from '@/components/admin-seo-settings'

export default function AdminSeoSettingsPage() {
  return <div className="admin-page">
    <div className="admin-page-heading"><div><span className="section-kicker">DISCOVERY</span><h1>SEO & sharing</h1><p>Control how your platform appears in search results and shared links.</p></div></div>
    <AdminSeoSettings />
  </div>
}
