import 'server-only'
import { count, desc, eq, inArray } from 'drizzle-orm'
import { boolean, integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core'
import { db } from '@/lib/db'
import { authUsers, videoAdmins, videoCategories, videoComments, videoPublishers, videoReactions } from '@/lib/admin-schema'
import { defaultSiteSettings, getSiteSettings } from '@/lib/site-settings'

export const videos = pgTable('videos', {
  id: text('id').primaryKey(), userId: text('user_id').notNull(), title: text('title').notNull(),
  description: text('description').notNull(), category: text('category').notNull(), blobPath: text('blob_path').notNull(),
  mimeType: text('mime_type').notNull(), thumbnailBlobPath: text('thumbnail_blob_path'), createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(), published: boolean('published').notNull().default(false),
  premiumOnly: boolean('premium_only').notNull().default(false), isShort: boolean('is_short').notNull().default(false), viewCount: integer('view_count').notNull().default(0),
})
export type Video = { id: string; title: string; description: string; category: string; createdAt: string; premiumOnly: boolean; isShort: boolean; viewCount: number; likes: number; dislikes: number; commentCount: number; publisherName: string; publisherAvatarUrl: string | null; isVerifiedPublisher: boolean; thumbnailUrl: string | null }

export async function getVideoReactionCounts(videoIds: string[]) {
  const totals = new Map(videoIds.map((id) => [id, { likes: 0, dislikes: 0 }]))
  if (!videoIds.length) return totals
  const rows = await db.select({ videoId: videoReactions.videoId, reaction: videoReactions.reaction, total: count() }).from(videoReactions).where(inArray(videoReactions.videoId, videoIds)).groupBy(videoReactions.videoId, videoReactions.reaction)
  for (const row of rows) {
    const total = totals.get(row.videoId)
    if (!total) continue
    if (row.reaction === 'like') total.likes = row.total
    if (row.reaction === 'dislike') total.dislikes = row.total
  }
  return totals
}

export async function getVideoCommentCounts(videoIds: string[]) {
  const totals = new Map(videoIds.map((id) => [id, 0]))
  if (!videoIds.length) return totals
  const rows = await db.select({ videoId: videoComments.videoId, total: count() }).from(videoComments).where(inArray(videoComments.videoId, videoIds)).groupBy(videoComments.videoId)
  for (const row of rows) totals.set(row.videoId, row.total)
  return totals
}

export async function getVideoCategories(): Promise<string[]> {
  const rows = await db.select({ name: videoCategories.name }).from(videoCategories).orderBy(videoCategories.name)
  return rows.map(({ name }) => name)
}

export async function getPublishedVideos(): Promise<{ videos: Video[]; categories: string[]; available: boolean; settings: Awaited<ReturnType<typeof getSiteSettings>> }> {
  try {
    const [rows, categories, settings] = await Promise.all([
      db.select({ id: videos.id, title: videos.title, description: videos.description, category: videos.category, createdAt: videos.createdAt, premiumOnly: videos.premiumOnly, isShort: videos.isShort, viewCount: videos.viewCount, thumbnailBlobPath: videos.thumbnailBlobPath, publisherName: authUsers.name, publisherAvatarUrl: authUsers.image, verifiedPublisherId: videoAdmins.userId, approvedPublisherId: videoPublishers.userId }).from(videos).leftJoin(authUsers, eq(videos.userId, authUsers.id)).leftJoin(videoAdmins, eq(videos.userId, videoAdmins.userId)).leftJoin(videoPublishers, eq(videos.userId, videoPublishers.userId)).where(eq(videos.published, true)).orderBy(desc(videos.createdAt)).limit(100),
      getVideoCategories(),
      getSiteSettings(),
    ])
    const [reactions, comments] = await Promise.all([getVideoReactionCounts(rows.map((row) => row.id)), getVideoCommentCounts(rows.map((row) => row.id))])
    return { videos: rows.map((row) => ({ ...row, isVerifiedPublisher: Boolean(row.verifiedPublisherId || row.approvedPublisherId), publisherName: row.publisherName || 'cursory.click creator', commentCount: comments.get(row.id) ?? 0, ...(reactions.get(row.id) ?? { likes: 0, dislikes: 0 }), createdAt: row.createdAt.toISOString(), publisherAvatarUrl: row.publisherAvatarUrl, thumbnailUrl: row.thumbnailBlobPath ? `/api/videos/${row.id}/thumbnail` : null })), categories, available: true, settings }
  } catch (error) { console.error('Could not load the video catalog', error); return { videos: [], categories: [], available: false, settings: defaultSiteSettings } }
}
