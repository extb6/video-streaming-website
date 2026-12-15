'use client'

import { useState, type FormEvent } from 'react'
import useSWR from 'swr'
import { Megaphone, Pin, PinOff, Plus, Save } from 'lucide-react'

type AnnouncementRow = { id: string; title: string; body: string; isPinned: boolean; isPublished: boolean; createdAt: string; updatedAt: string }
const fetcher = async (url: string): Promise<{ announcements: AnnouncementRow[] }> => {
  const response = await fetch(url, { cache: 'no-store' })
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || 'Could not load announcements.')
  return result
}

export function AdminAnnouncements() {
  const { data, error, isLoading, mutate } = useSWR('/api/admin/announcements', fetcher)
  const [drafts, setDrafts] = useState<Record<string, { title: string; body: string }>>({})
  const [busyId, setBusyId] = useState('')
  const [message, setMessage] = useState('')
  const [formError, setFormError] = useState('')

  async function createAnnouncement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const values = new FormData(form)
    setBusyId('new')
    setMessage('')
    setFormError('')
    try {
      const response = await fetch('/api/admin/announcements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: values.get('title'), body: values.get('body'), isPinned: values.get('isPinned') === 'on', isPublished: values.get('isPublished') === 'on' }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not publish the announcement.')
      form.reset()
      setMessage('Announcement created. Published updates appear on the home page and dashboards.')
      await mutate()
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'Could not publish the announcement.')
    } finally {
      setBusyId('')
    }
  }

  async function updateAnnouncement(announcement: AnnouncementRow, changes: Record<string, unknown>) {
    setBusyId(announcement.id)
    setMessage('')
    setFormError('')
    try {
      const response = await fetch('/api/admin/announcements', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: announcement.id, ...changes }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not update the announcement.')
      setDrafts((current) => {
        const next = { ...current }
        delete next[announcement.id]
        return next
      })
      setMessage('Announcement updated.')
      await mutate()
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'Could not update the announcement.')
    } finally {
      setBusyId('')
    }
  }

  const announcements = data?.announcements ?? []
  return <div className="admin-page">
    <div className="admin-page-heading"><div><span className="section-kicker">PUBLISHING</span><h1>Announcements</h1><p>Write studio updates and choose what appears across the site.</p></div></div>
    {message && <p className="admin-success" role="status">{message}</p>}{(error || formError) && <p className="admin-alert" role="alert">{formError || error?.message}</p>}
    <section className="admin-panel admin-announcement-create"><div className="admin-panel-heading"><div><h2>New announcement</h2><p>Published announcements appear on the public home page and member and publisher dashboards.</p></div></div><form className="admin-form" onSubmit={createAnnouncement}>
      <label>Title<input name="title" required maxLength={120} placeholder="A clear, useful headline" /></label>
      <label>Message<textarea name="body" required maxLength={2000} rows={4} placeholder="Share the update with your community…" /></label>
      <div className="admin-announcement-options"><label className="admin-checkbox"><input name="isPinned" type="checkbox" /><span><strong>Pin this announcement</strong><small>Keep it at the top of each announcement feed.</small></span></label><label className="admin-checkbox"><input name="isPublished" type="checkbox" defaultChecked /><span><strong>Publish now</strong><small>Unpublished announcements remain visible only here.</small></span></label></div>
      <button className="admin-primary-button" disabled={busyId === 'new'}><Plus size={16} />{busyId === 'new' ? 'Publishing…' : 'Create announcement'}</button>
    </form></section>
    <section className="admin-announcement-list" aria-labelledby="announcement-list-heading"><div className="admin-panel-heading"><div><h2 id="announcement-list-heading">All announcements</h2><p>{announcements.length} total · pinned updates appear first.</p></div></div>
      {isLoading ? <p className="admin-loading" role="status">Loading announcements…</p> : !announcements.length ? <div className="admin-panel admin-empty"><Megaphone size={24} /><p>Your announcements will appear here.</p></div> : announcements.map((announcement) => {
        const draft = drafts[announcement.id] ?? { title: announcement.title, body: announcement.body }
        return <article className="admin-panel admin-announcement-card" key={announcement.id}>
          <div className="admin-announcement-card-heading"><div><span className="section-kicker">{announcement.isPublished ? 'PUBLISHED' : 'DRAFT'}</span><time dateTime={announcement.createdAt}>{new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(new Date(announcement.createdAt))}</time></div><div className="admin-announcement-badges">{announcement.isPinned && <span className="announcement-pin-label"><Pin size={13} />Pinned</span>}<span className={`status-pill${announcement.isPublished ? ' published' : ''}`}>{announcement.isPublished ? 'Live' : 'Draft'}</span></div></div>
          <div className="admin-form"><label>Title<input value={draft.title} maxLength={120} onChange={(event) => setDrafts((current) => ({ ...current, [announcement.id]: { ...draft, title: event.target.value } }))} /></label><label>Message<textarea value={draft.body} maxLength={2000} rows={3} onChange={(event) => setDrafts((current) => ({ ...current, [announcement.id]: { ...draft, body: event.target.value } }))} /></label></div>
          <div className="admin-announcement-actions"><button className="admin-secondary-button" type="button" disabled={busyId === announcement.id} onClick={() => void updateAnnouncement(announcement, { title: draft.title, body: draft.body })}><Save size={15} />Save content</button><button className="admin-secondary-button" type="button" disabled={busyId === announcement.id} onClick={() => void updateAnnouncement(announcement, { isPinned: !announcement.isPinned })}>{announcement.isPinned ? <PinOff size={15} /> : <Pin size={15} />}{announcement.isPinned ? 'Unpin' : 'Pin'}</button><button className="admin-secondary-button" type="button" disabled={busyId === announcement.id} onClick={() => void updateAnnouncement(announcement, { isPublished: !announcement.isPublished })}>{announcement.isPublished ? 'Unpublish' : 'Publish'}</button></div>
        </article>
      })}
    </section>
  </div>
}
