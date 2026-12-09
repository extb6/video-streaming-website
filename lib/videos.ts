import { desc, eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/node-postgres'
import { boolean, pgTable, text, timestamp } from 'drizzle-orm/pg-core'
import { Pool } from 'pg'

const videos = pgTable('videos', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  category: text('category').notNull(),
  blobPath: text('blob_path').notNull(),
  mimeType: text('mime_type').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  published: boolean('published').notNull(),
})

export type Video = { id: string; title: string; description: string; category: string; createdAt: string }

const pool = process.env.DATABASE_URL ? new Pool({ connectionString: process.env.DATABASE_URL, max: 2 }) : null

export async function getPublishedVideos(): Promise<{ videos: Video[]; available: boolean }> {
  if (!pool) return { videos: [], available: false }
  try {
    const db = drizzle(pool)
    const rows = await db.select({ id: videos.id, title: videos.title, description: videos.description, category: videos.category, createdAt: videos.createdAt }).from(videos).where(eq(videos.published, true)).orderBy(desc(videos.createdAt)).limit(100)
    return { videos: rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() })), available: true }
  } catch (error) {
    console.error('Could not load the video catalog', error)
    return { videos: [], available: false }
  }
}
