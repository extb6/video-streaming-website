'use client'

import useSWR from 'swr'
import type { Announcement } from '@/lib/announcement-types'

const fetcher = async (url: string): Promise<{ announcements: Announcement[] }> => {
  const response = await fetch(url, { cache: 'no-store' })
  if (!response.ok) throw new Error('Could not load announcements.')
  return response.json()
}

export function AnnouncementFeed({ initialAnnouncements, surface = 'public' }: { initialAnnouncements: Announcement[]; surface?: 'public' | 'dashboard' }) {
  const { data } = useSWR('/api/announcements', fetcher, {
    fallbackData: { announcements: initialAnnouncements },
    refreshInterval: 60000,
  })
  const announcements = data?.announcements ?? initialAnnouncements
  if (!announcements.length) return null

  return <section className={`announcement-feed announcement-feed-${surface}`} aria-label="Announcements">
    {announcements.map((announcement) => <article className="announcement-item" key={announcement.id}>
      <div className="announcement-item-heading">
        {announcement.isPinned && <span className="announcement-pin-label">Pinned update</span>}
        <time dateTime={announcement.createdAt}>{new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(announcement.createdAt))}</time>
      </div>
      <h2>{announcement.title}</h2>
      <p>{announcement.body}</p>
    </article>)}
  </section>
}
