import { AdminNotificationSettings } from '@/components/admin-notification-settings'

export default function AdminNotificationsPage() {
  return <div className="admin-page">
    <div className="admin-page-heading"><div><span className="section-kicker">MEMBER EXPERIENCE</span><h1>Notifications</h1><p>Set delivery preferences and the copy used for key account events.</p></div></div>
    <AdminNotificationSettings />
  </div>
}
