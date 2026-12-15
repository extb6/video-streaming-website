import { Mail, ShieldCheck, UserRound } from 'lucide-react'
import { SignOutButton } from '@/components/sign-out-button'
import { ProfileAvatarEditor } from '@/components/profile-avatar-editor'

export function AccountSettings({ name, email, imageUrl }: { name: string; email: string; imageUrl: string | null }) {
  return <div className="admin-page">
    <div className="admin-page-heading"><div><span className="section-kicker">YOUR CURSORY ACCOUNT</span><h1>Account settings</h1><p>Review your account details and access controls.</p></div></div>
    <section className="admin-panel account-settings-card"><div className="admin-panel-heading"><div><h2>Profile</h2><p>Identity details used for your cursory.click account.</p></div></div>
      <ProfileAvatarEditor name={name} imageUrl={imageUrl} />
      <div className="account-profile-row"><span className="shortcut-icon"><UserRound size={19} /></span><div><small>Display name</small><strong>{name || 'cursory.click member'}</strong></div></div>
      <div className="account-profile-row"><span className="shortcut-icon"><Mail size={19} /></span><div><small>Email address</small><strong>{email}</strong></div></div>
    </section>
    <section className="admin-panel account-settings-card"><div className="admin-panel-heading"><div><h2>Privacy and access</h2><p>Watch history is scoped to your account. Payment references are shared only with administrators reviewing a request.</p></div></div><div className="account-profile-row"><span className="shortcut-icon"><ShieldCheck size={19} /></span><div><strong>Secure sign-in</strong><small>cursory.click uses email and password authentication. Sign out on shared devices.</small></div><SignOutButton className="admin-secondary-button" /></div></section>
  </div>
}
