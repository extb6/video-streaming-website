'use client'

import { useMemo, useState } from 'react'
import useSWR from 'swr'
import { Search, ShieldCheck, Shield, Trash2 } from 'lucide-react'

type Member = { id: string; name: string; email: string; emailVerified: boolean; createdAt: string; isAdmin: boolean }
type MemberResponse = { users: Member[] }
const fetcher = async (url: string): Promise<MemberResponse> => {
  const response = await fetch(url)
  if (!response.ok) throw new Error('Could not load members.')
  return response.json()
}

export function AdminUsers({ currentUserId }: { currentUserId: string }) {
  const { data, error, isLoading, mutate } = useSWR('/api/admin/users', fetcher)
  const [query, setQuery] = useState('')
  const [busyId, setBusyId] = useState('')
  const [message, setMessage] = useState('')
  const [formError, setFormError] = useState('')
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

  async function deleteMember(user: Member) {
    if (!window.confirm(`Permanently delete ${user.name || user.email}? Their account and uploaded videos will be removed.`)) return
    setBusyId(user.id); setMessage(''); setFormError('')
    try {
      const response = await fetch(`/api/admin/users/${user.id}`, { method: 'DELETE' })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not delete member.')
      await mutate(); setMessage('Member account and owned video files deleted.')
    } catch (cause) { setFormError(cause instanceof Error ? cause.message : 'Could not delete member.') } finally { setBusyId('') }
  }

  return <div className="admin-page">
    <div className="admin-page-heading"><div><span className="section-kicker">COMMUNITY</span><h1>Members</h1><p>Review registered accounts and manage administrator access.</p></div><span className="admin-count">{data?.users.length ?? 0} members</span></div>
    <div className="admin-toolbar"><label className="admin-search"><Search size={17} /><span className="sr-only">Search members</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name or email" /></label><span className="admin-toolbar-note">Up to 200 recent accounts</span></div>
    {message && <p className="admin-success" role="status">{message}</p>}{(error || formError) && <p className="admin-alert" role="alert">{formError || error?.message}</p>}
    <section className="admin-panel"><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Member</th><th>Joined</th><th>Account</th><th>Access</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>{users.map((user) => <tr key={user.id}><td><strong className="admin-table-title">{user.name || 'Unnamed member'}</strong><small className="admin-table-subtitle">{user.email}</small></td><td>{new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(user.createdAt))}</td><td><span className={`status-pill${user.emailVerified ? ' published' : ''}`}>{user.emailVerified ? 'Verified' : 'Unverified'}</span></td><td><span className="member-access">{user.isAdmin ? <ShieldCheck size={15} /> : <Shield size={15} />}{user.isAdmin ? 'Administrator' : 'Member'}</span></td><td><div className="admin-row-actions"><button className="admin-text-action" type="button" disabled={busyId === user.id || user.id === currentUserId} onClick={() => void updateAdmin(user)}>{user.isAdmin ? 'Remove admin' : 'Make admin'}</button><button className="admin-icon-action danger" type="button" disabled={busyId === user.id || user.id === currentUserId || user.isAdmin} onClick={() => void deleteMember(user)} aria-label={`Delete ${user.name || user.email}`} title={user.isAdmin ? 'Remove admin access before deleting' : user.id === currentUserId ? 'You cannot delete your own account' : 'Delete member'}><Trash2 size={16} /></button></div></td></tr>)}</tbody></table>{!isLoading && !users.length && <div className="admin-empty"><Search size={22} /><p>{query ? 'No members match that search.' : 'No registered members yet.'}</p></div>}{isLoading && <p className="admin-loading" role="status">Loading members…</p>}</div></section>
    <p className="admin-footnote">At least one administrator must remain. You cannot remove your own access or delete your own account here.</p>
  </div>
}
