import 'server-only'
import { desc, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { videoAnnouncements } from '@/lib/admin-schema'
import type { Announcement } from '@/lib/announcement-types'

export type { Announcement } from '@/lib/announcement-types'

export async function getPublishedAnnouncements(): Promise<Announcement[]> {
  const rows = await db.select({
    id: videoAnnouncements.id,
    title: videoAnnouncements.title,
    body: videoAnnouncements.body,
    isPinned: videoAnnouncements.isPinned,
    createdAt: videoAnnouncements.createdAt,
    updatedAt: videoAnnouncements.updatedAt,
  }).from(videoAnnouncements)
    .where(eq(videoAnnouncements.isPublished, true))
    .orderBy(desc(videoAnnouncements.isPinned), desc(videoAnnouncements.createdAt))
    .limit(20)

  return rows.map((announcement) => ({
    ...announcement,
    createdAt: announcement.createdAt.toISOString(),
    updatedAt: announcement.updatedAt.toISOString(),
  }))
}
