'use client'

import Link from 'next/link'
import useSWR from 'swr'
import { Bell, CheckCheck, Check } from 'lucide-react'

type NotificationItem = { id: string; title: string; body: string; actionUrl: string | null; readAt: string | null; createdAt: string }
type NotificationData = { notifications: NotificationItem[]; unreadCount: number }
const fetcher = async (url: string): Promise<NotificationData> => { const response = await fetch(url, { cache: 'no-store' }); if (!response.ok) throw new Error('Could not load notifications.'); return response.json() }

export function NotificationDropdown() {
  const { data, error, mutate } = useSWR('/api/account/notifications', fetcher, { refreshInterval: 30000 })
  const items = data?.notifications.slice(0, 6) ?? []

  async function markRead(id: string) {
    const response = await fetch('/api/account/notifications', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) })
    if (response.ok) await mutate()
  }
  async function markAllRead() {
    const response = await fetch('/api/account/notifications', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: 'all' }) })
    if (response.ok) await mutate()
  }

  return <details className="notification-dropdown">
    <summary className="icon-button notification-nav-button" aria-label={`Notifications${data?.unreadCount ? `, ${data.unreadCount} unread` : ''}`} title="Notifications"><Bell size={20} aria-hidden="true" />{Boolean(data?.unreadCount) && <span className="notification-nav-count">{data!.unreadCount > 99 ? '99+' : data!.unreadCount}</span>}</summary>
    <section className="notification-dropdown-panel" aria-label="Recent notifications"><div className="notification-dropdown-heading"><div><strong>Notifications</strong><small>{data?.unreadCount ? `${data.unreadCount} unread` : 'You’re all caught up'}</small></div>{Boolean(data?.unreadCount) && <button className="notification-mark-all" type="button" onClick={() => void markAllRead()}><CheckCheck size={14} /> Mark all read</button>}</div>
      {error ? <p className="notification-dropdown-empty" role="alert">Could not load notifications.</p> : !items.length ? <p className="notification-dropdown-empty">No notifications yet.</p> : <div className="notification-dropdown-list">{items.map((item) => <article className={`notification-dropdown-item${item.readAt ? '' : ' unread'}`} key={item.id}><div className="notification-dropdown-copy"><div className="notification-title-row"><strong>{item.actionUrl ? <Link href={item.actionUrl} onClick={() => { if (!item.readAt) void markRead(item.id) }}>{item.title}</Link> : item.title}</strong>{!item.readAt && <span className="notification-unread-dot" aria-label="Unread" />}</div><p>{item.body}</p><small>{new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(new Date(item.createdAt))}</small></div>{!item.readAt && <button className="admin-icon-action" type="button" onClick={() => void markRead(item.id)} aria-label={`Mark ${item.title} as read`}><Check size={15} /></button>}</article>)}</div>}
      <Link className="notification-dropdown-footer" href="/account#notifications">View all notifications</Link>
    </section>
  </details>
}
