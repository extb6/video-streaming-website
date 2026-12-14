import 'server-only'
import { desc, eq } from 'drizzle-orm'
import { boolean, integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core'
import { db } from '@/lib/db'
import { videoCategories } from '@/lib/admin-schema'
import { defaultSiteSettings, getSiteSettings } from '@/lib/site-settings'

export const videos = pgTable('videos', {
  id: text('id').primaryKey(), userId: text('user_id').notNull(), title: text('title').notNull(),
  description: text('description').notNull(), category: text('category').notNull(), blobPath: text('blob_path').notNull(),
  mimeType: text('mime_type').notNull(), createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(), published: boolean('published').notNull().default(false),
  premiumOnly: boolean('premium_only').notNull().default(false), viewCount: integer('view_count').notNull().default(0),
})
export type Video = { id: string; title: string; description: string; category: string; createdAt: string; premiumOnly: boolean; viewCount: number }

export async function getVideoCategories(): Promise<string[]> {
  const rows = await db.select({ name: videoCategories.name }).from(videoCategories).orderBy(videoCategories.name)
  return rows.map(({ name }) => name)
}

export async function getPublishedVideos(): Promise<{ videos: Video[]; categories: string[]; available: boolean; settings: Awaited<ReturnType<typeof getSiteSettings>> }> {
  try {
    const [rows, categories, settings] = await Promise.all([
      db.select({ id: videos.id, title: videos.title, description: videos.description, category: videos.category, createdAt: videos.createdAt, premiumOnly: videos.premiumOnly, viewCount: videos.viewCount }).from(videos).where(eq(videos.published, true)).orderBy(desc(videos.createdAt)).limit(100),
      getVideoCategories(),
      getSiteSettings(),
    ])
    return { videos: rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() })), categories, available: true, settings }
  } catch (error) { console.error('Could not load the video catalog', error); return { videos: [], categories: [], available: false, settings: defaultSiteSettings } }
}
