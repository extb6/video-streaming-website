'use client'

import { useMemo, useState, type FormEvent } from 'react'
import useSWR from 'swr'
import { Search, ShieldCheck, Shield, Trash2, UserRound, Wallet, Mail, Eye, UserPlus, X, LogIn } from 'lucide-react'
import { authClient } from '@/lib/auth-client'
import { UserAvatar } from '@/components/user-avatar'

type Member = { id: string; name: string; email: string; image: string | null; emailVerified: boolean; createdAt: string; isAdmin: boolean; status: string; balanceCents: number; subscription: { status: string; currentPeriodEnd: string | null } }
type MemberResponse = { users: Member[] }
type MemberDetail = { user: Pick<Member, 'id' | 'name' | 'email' | 'image' | 'emailVerified' | 'createdAt'>; isAdmin: boolean; status: string; statusNote: string; balanceCents: number; subscription: { status: string; currentPeriodEnd: string | null }; transactions: { id: string; kind: string; amountCents: number; balanceAfterCents: number; note: string | null; createdAt: string }[]; history: { videoId: string; title: string | null; category: string | null; watchedAt: string }[]; paymentRequests: { id: string; amountCents: number; currency: string; status: string; createdAt: string }[] }
const fetcher = async (url: string): Promise<MemberResponse> => { const response = await fetch(url); if (!response.ok) throw new Error('Could not load members.'); return response.json() }
function formatMoney(cents: number, currency = 'USD') { return new Intl.NumberFormat('en', { style: 'currency', currency }).format(cents / 100) }
function formatDate(value: string) { return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value)) }

export function AdminUsers({ currentUserId }: { currentUserId: string }) {
  const { data, error, isLoading, mutate } = useSWR('/api/admin/users', fetcher)
  const [query, setQuery] = useState('')
  const [busyId, setBusyId] = useState('')
  const [message, setMessage] = useState('')
  const [formError, setFormError] = useState('')
  const [detail, setDetail] = useState<MemberDetail | null>(null)
  const [creating, setCreating] = useState(false)
  const [walletAmount, setWalletAmount] = useState('')
  const [walletKind, setWalletKind] = useState<'credit' | 'debit'>('credit')
  const [noticeTitle, setNoticeTitle] = useState('')
  const [noticeBody, setNoticeBody] = useState('')
  const [sendEmail, setSendEmail] = useState(false)
  const users = useMemo(() => data?.users.filter((user) => `${user.name} ${user.email}`.toLowerCase().includes(query.toLowerCase())) ?? [], [data?.users, query])

  async function updateAdmin(user: Member) {
    setBusyId(user.id); setMessage(''); setFormError('')
    try {
      const response = await fetch(`/api/admin/users/${user.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ admin: !user.isAdmin }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not update access.')
      await mutate(); setMessage(user.isAdmin ? 'Administrator access removed.' : 'Administrator access granted.')
    } catch (cause) { setFormError(cause instanceof Error ? cause.message : 'Could not update access.') } finally { setBusyId('') }
  }

  async function loginAsMember(user: Member) {
    setBusyId(user.id); setMessage(''); setFormError('')
    try {
      const result = await authClient.admin.impersonateUser({ userId: user.id })
      if (result.error) throw new Error(result.error.message || 'Could not sign in as this member.')
      window.location.assign('/')
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'Could not sign in as this member.')
      setBusyId('')
    }
  }

  async function openDetails(user: Member) {
    setBusyId(user.id); setFormError(''); setMessage('')
    try {
      const response = await fetch(`/api/admin/users/${user.id}`, { cache: 'no-store' })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not load member details.')
      setDetail(result); setWalletAmount(''); setNoticeTitle(''); setNoticeBody(''); setSendEmail(false)
    } catch (cause) { setFormError(cause instanceof Error ? cause.message : 'Could not load member details.') } finally { setBusyId('') }
  }

  async function saveDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!detail) return
    setBusyId(detail.user.id); setMessage(''); setFormError('')
    const form = new FormData(event.currentTarget)
    try {
      const response = await fetch(`/api/admin/users/${detail.user.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: form.get('name'), email: form.get('email'), status: form.get('status'), note: form.get('note'), premium: form.get('premium') === 'on' }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not save member details.')
      await openDetails({ ...detail.user, emailVerified: detail.user.emailVerified, createdAt: detail.user.createdAt, isAdmin: detail.isAdmin, status: String(form.get('status')), balanceCents: detail.balanceCents, subscription: detail.subscription })
      await mutate(); setMessage('Member details saved.')
    } catch (cause) { setFormError(cause instanceof Error ? cause.message : 'Could not save member details.') } finally { setBusyId('') }
  }

  async function adjustWallet(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!detail) return
    const cents = Math.round(Number(walletAmount) * 100) * (walletKind === 'credit' ? 1 : -1)
    if (!Number.isSafeInteger(cents) || cents === 0) { setFormError('Enter a valid amount greater than zero.'); return }
    setBusyId(detail.user.id); setMessage(''); setFormError('')
    const form = new FormData(event.currentTarget)
    try {
      const response = await fetch(`/api/admin/users/${detail.user.id}/wallet`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ amountCents: cents, note: form.get('note') }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not adjust wallet.')
      setDetail((previous) => previous ? { ...previous, balanceCents: result.balanceCents } : previous)
      await mutate(); setWalletAmount(''); setMessage('Wallet adjustment recorded in the ledger.')
    } catch (cause) { setFormError(cause instanceof Error ? cause.message : 'Could not adjust wallet.') } finally { setBusyId('') }
  }

  async function sendNotice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!detail) return
    setBusyId(detail.user.id); setMessage(''); setFormError('')
    try {
      const response = await fetch('/api/admin/notifications', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: detail.user.id, title: noticeTitle, body: noticeBody, email: sendEmail }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not send notification.')
      setNoticeTitle(''); setNoticeBody(''); setMessage(result.emailSent ? 'Notification and email sent.' : result.warning || 'In-app notification sent.')
    } catch (cause) { setFormError(cause instanceof Error ? cause.message : 'Could not send notification.') } finally { setBusyId('') }
  }

  async function createMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusyId('new'); setMessage(''); setFormError('')
    const values = Object.fromEntries(new FormData(event.currentTarget).entries())
    try {
      const response = await fetch('/api/admin/users', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(values) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not create member.')
      setCreating(false); await mutate(); setMessage('Member account created.')
    } catch (cause) { setFormError(cause instanceof Error ? cause.message : 'Could not create member.') } finally { setBusyId('') }
  }

  async function deleteMember(user: Member) {
    if (!window.confirm(`Permanently delete ${user.name || user.email}? Their account and uploaded videos will be removed.`)) return
    setBusyId(user.id); setMessage(''); setFormError('')
    try {
      const response = await fetch(`/api/admin/users/${user.id}`, { method: 'DELETE' })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not delete member.')
      setDetail(null); await mutate(); setMessage('Member account and owned video files deleted.')
    } catch (cause) { setFormError(cause instanceof Error ? cause.message : 'Could not delete member.') } finally { setBusyId('') }
  }

  return <div className="admin-page">
    <div className="admin-page-heading"><div><span className="section-kicker">COMMUNITY</span><h1>Members</h1><p>Review member profiles, manage access, and maintain account balances.</p></div><button className="admin-primary-button" type="button" onClick={() => setCreating(true)}><UserPlus size={16} />Create member</button></div>
    <div className="admin-toolbar"><label className="admin-search"><Search size={17} /><span className="sr-only">Search members</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name or email" /></label><span className="admin-toolbar-note">{data?.users.length ?? 0} recent accounts</span></div>
    {message && <p className="admin-success" role="status">{message}</p>}{(error || formError) && <p className="admin-alert" role="alert">{formError || error?.message}</p>}
    <section className="admin-panel"><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Member</th><th>Joined</th><th>Plan</th><th>Wallet</th><th>Status</th><th>Access</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>{users.map((user) => <tr key={user.id}><td><div className="admin-member-identity"><UserAvatar imageUrl={user.image} name={user.name || user.email} /><span><strong className="admin-table-title">{user.name || 'Unnamed member'}</strong><small className="admin-table-subtitle">{user.email}</small></span></div></td><td>{formatDate(user.createdAt)}</td><td>{user.subscription.status === 'active' ? 'Premium' : 'Free'}</td><td>{formatMoney(user.balanceCents)}</td><td><span className={`status-pill${user.status === 'active' ? ' published' : ''}`}>{user.status}</span></td><td><span className="member-access">{user.isAdmin ? <ShieldCheck size={15} /> : <Shield size={15} />}{user.isAdmin ? 'Administrator' : 'Member'}</span></td><td><div className="admin-row-actions"><button className="admin-icon-action" type="button" disabled={busyId === user.id} onClick={() => void openDetails(user)} aria-label={`View ${user.name || user.email}`} title="View member details"><Eye size={16} /></button>{!user.isAdmin && user.status === 'active' && user.id !== currentUserId && <button className="admin-icon-action" type="button" disabled={busyId === user.id} onClick={() => void loginAsMember(user)} aria-label={`Log in as ${user.name || user.email}`} title="Log in as member"><LogIn size={16} /></button>}<button className="admin-text-action" type="button" disabled={busyId === user.id || user.id === currentUserId} onClick={() => void updateAdmin(user)}>{user.isAdmin ? 'Remove admin' : 'Make admin'}</button><button className="admin-icon-action danger" type="button" disabled={busyId === user.id || user.id === currentUserId || user.isAdmin} onClick={() => void deleteMember(user)} aria-label={`Delete ${user.name || user.email}`} title={user.isAdmin ? 'Remove admin access before deleting' : user.id === currentUserId ? 'You cannot delete your own account' : 'Delete member'}><Trash2 size={16} /></button></div></td></tr>)}</tbody></table>{!isLoading && !users.length && <div className="admin-empty"><Search size={22} /><p>{query ? 'No members match that search.' : 'No registered members yet.'}</p></div>}{isLoading && <p className="admin-loading" role="status">Loading members…</p>}</div></section>
    <p className="admin-footnote">At least one administrator must remain. Suspended members cannot use account or video features. Account deletion also removes associated records and uploaded files.</p>
    {creating && <div className="admin-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setCreating(false) }}><section className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="create-member-title"><div className="admin-modal-heading"><div><span className="section-kicker">NEW ACCOUNT</span><h2 id="create-member-title">Create member</h2></div><button className="admin-icon-action" type="button" onClick={() => setCreating(false)} aria-label="Close create member dialog"><X size={18} /></button></div><form className="admin-form" onSubmit={createMember}><label>Name<input name="name" required maxLength={100} autoComplete="name" /></label><label>Email<input name="email" type="email" required maxLength={254} autoComplete="email" /></label><label>Temporary password<input name="password" type="password" required minLength={8} maxLength={128} autoComplete="new-password" /><small>Share this securely with the member; it is never stored or displayed again.</small></label><div className="admin-modal-actions"><button className="admin-secondary-button" type="button" onClick={() => setCreating(false)}>Cancel</button><button className="admin-primary-button" disabled={busyId === 'new'}><UserPlus size={16} />Create account</button></div></form></section></div>}
    {detail && <div className="admin-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setDetail(null) }}><section className="admin-modal member-detail-modal" role="dialog" aria-modal="true" aria-labelledby="member-detail-title"><div className="admin-modal-heading"><div className="admin-member-profile-heading"><UserAvatar imageUrl={detail.user.image} name={detail.user.name || detail.user.email} className="admin-member-avatar-large" /><span><span className="section-kicker">MEMBER PROFILE</span><h2 id="member-detail-title">{detail.user.name}</h2><p>{detail.user.email} · Joined {formatDate(detail.user.createdAt)}</p></span></div><button className="admin-icon-action" type="button" onClick={() => setDetail(null)} aria-label="Close member details"><X size={18} /></button></div><div className="member-detail-summary"><span><small>Wallet</small><strong>{formatMoney(detail.balanceCents)}</strong></span><span><small>Membership</small><strong>{detail.subscription.status === 'active' ? 'Premium' : 'Free'}</strong></span><span><small>Account</small><strong>{detail.status}</strong></span></div><form className="admin-form member-profile-form" onSubmit={saveDetails}><h3>Profile and access</h3><label>Name<input name="name" defaultValue={detail.user.name} required maxLength={100} /></label><label>Email<input name="email" type="email" defaultValue={detail.user.email} required maxLength={254} /></label><label>Account status<select name="status" defaultValue={detail.status}><option value="active">Active</option><option value="suspended" disabled={detail.isAdmin}>Suspended</option></select></label><label className="admin-checkbox"><input type="checkbox" name="premium" defaultChecked={detail.subscription.status === 'active'} /><span><strong>Premium access</strong><small>Grant or end one month of Premium access</small></span></label><label>Status note<input name="note" defaultValue={detail.statusNote} maxLength={500} placeholder="Optional internal note" /></label><button className="admin-primary-button" disabled={busyId === detail.user.id}>Save profile</button></form><form className="admin-form member-profile-form" onSubmit={adjustWallet}><h3>Wallet adjustment</h3><div className="admin-form-grid"><label>Action<select value={walletKind} onChange={(event) => setWalletKind(event.target.value as typeof walletKind)}><option value="credit">Credit</option><option value="debit">Debit</option></select></label><label>Amount in USD<input type="number" min="0.01" max="100000" step="0.01" required value={walletAmount} onChange={(event) => setWalletAmount(event.target.value)} /></label></div><label>Ledger note<input name="note" maxLength={500} placeholder="Reason for adjustment" /></label><button className="admin-secondary-button" disabled={busyId === detail.user.id}><Wallet size={15} />Record adjustment</button></form><form className="admin-form member-profile-form" onSubmit={sendNotice}><h3>Send message</h3><label>Notification title<input value={noticeTitle} onChange={(event) => setNoticeTitle(event.target.value)} required maxLength={120} /></label><label>Message<textarea value={noticeBody} onChange={(event) => setNoticeBody(event.target.value)} required maxLength={4000} rows={3} /></label><label className="admin-checkbox"><input type="checkbox" checked={sendEmail} onChange={(event) => setSendEmail(event.target.checked)} /><span><strong>Also send by email</strong><small>Email is sent only when SMTP is configured.</small></span></label><button className="admin-secondary-button" disabled={busyId === detail.user.id}><Mail size={15} />Send notification</button></form><section className="member-ledger"><h3>Recent wallet activity</h3>{detail.transactions.length ? detail.transactions.map((item) => <div className="member-ledger-row" key={item.id}><span><strong>{item.kind.replaceAll('_', ' ')}</strong><small>{item.note || formatDate(item.createdAt)}</small></span><strong>{formatMoney(item.amountCents)}</strong></div>) : <p className="admin-footnote">No wallet activity yet.</p>}<h3>Recent viewing</h3>{detail.history.slice(0, 5).map((item) => <div className="member-ledger-row" key={`${item.videoId}-${item.watchedAt}`}><span><strong>{item.title || 'Removed video'}</strong><small>{item.category || '—'}</small></span><small>{formatDate(item.watchedAt)}</small></div>)}<h3>Payment requests</h3>{detail.paymentRequests.length ? detail.paymentRequests.map((item) => <div className="member-ledger-row" key={item.id}><span><strong>{formatMoney(item.amountCents, item.currency)}</strong><small>{item.status}</small></span><small>{formatDate(item.createdAt)}</small></div>) : <p className="admin-footnote">No payment requests yet.</p>}</section></section></div>}
  </div>
}
