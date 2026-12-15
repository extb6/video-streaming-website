'use client'

import useSWR from 'swr'
import { Bell, Check } from 'lucide-react'

type Notification = { id: string; title: string; body: string; actionUrl: string | null; readAt: string | null; createdAt: string }
type ResponseData = { notifications: Notification[]; unreadCount: number }
const fetcher = async (url: string): Promise<ResponseData> => { const response = await fetch(url); if (!response.ok) throw new Error('Could not load notifications.'); return response.json() }

export function AccountNotifications() {
  const { data, error, mutate } = useSWR('/api/account/notifications', fetcher, { refreshInterval: 30000 })
  async function markRead(id: string) {
    const response = await fetch('/api/account/notifications', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) })
    if (response.ok) await mutate()
  }
  async function markAllRead() {
    const response = await fetch('/api/account/notifications', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: 'all' }) })
    if (response.ok) await mutate()
  }
  return <section className="admin-panel account-notifications" id="notifications"><div className="admin-panel-heading"><div><h2>Notifications</h2><p>{data?.unreadCount ? `${data.unreadCount} unread updates` : 'Messages and account updates from cursory.click.'}</p></div>{Boolean(data?.unreadCount) && <button className="admin-text-action" type="button" onClick={() => void markAllRead()}>Mark all read</button>}</div>
    {error && <p className="admin-alert" role="alert">{error.message}</p>}
    {!data?.notifications.length ? <div className="admin-empty"><Bell size={22} /><p>No notifications yet.</p></div> : <div className="notification-list">{data.notifications.slice(0, 8).map((item) => <article className={`notification-item${item.readAt ? '' : ' unread'}`} key={item.id}><div className="notification-copy"><div className="notification-title-row"><strong>{item.actionUrl ? <a href={item.actionUrl} onClick={() => { if (!item.readAt) void markRead(item.id) }}>{item.title}</a> : item.title}</strong>{!item.readAt && <span className="notification-unread-dot" aria-label="Unread" />}</div><p>{item.body}</p><small>{new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(item.createdAt))}</small></div>{!item.readAt && <button className="admin-icon-action" type="button" onClick={() => void markRead(item.id)} aria-label={`Mark ${item.title} as read`} title="Mark as read"><Check size={16} /></button>}</article>)}</div>}
  </section>
}
