import { randomUUID } from 'node:crypto'
import { and, count, eq, gte, sql } from 'drizzle-orm'
import { authorizeMutation, getActiveUser } from '@/lib/access'
import { getActiveVideoAd } from '@/lib/monetization'
import { db } from '@/lib/db'
import { getPublishedVideos, getVideoCategories, videos } from '@/lib/videos'
import { videoCategories } from '@/lib/admin-schema'
import { createVideoStorageAdminClient, getResumableUploadEndpoint, toSupabaseVideoReference, VIDEO_STORAGE_BUCKET } from '@/lib/video-storage'

export async function GET(request: Request) {
  const result = await getPublishedVideos()
  const viewer = await getActiveUser(request)
  const ad = await getActiveVideoAd(viewer?.id ?? null)
  return Response.json({ ...result, ad }, { status: result.available ? 200 : 503, headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(request: Request) {
  const user = await authorizeMutation(request)
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const categories = await getVideoCategories()
  if (!categories.length) return Response.json({ error: 'Video categories are unavailable.' }, { status: 503 })
  let input: unknown
  try { input = await request.json() } catch { return Response.json({ error: 'Invalid request' }, { status: 400 }) }
  if (!input || typeof input !== 'object') return Response.json({ error: 'Invalid request' }, { status: 400 })
  const { title, description, category, mimeType } = input as Record<string, unknown>
  if (typeof title !== 'string' || !title.trim() || title.length > 120 || typeof description !== 'string' || description.length > 2000 || typeof category !== 'string' || !categories.includes(category) || (mimeType !== 'video/mp4' && mimeType !== 'video/webm')) return Response.json({ error: 'Invalid video details' }, { status: 400 })
  const id = randomUUID()
  const videoPath = `videos/${id}/video.${mimeType === 'video/mp4' ? 'mp4' : 'webm'}`
  const thumbnailPath = `videos/${id}/thumbnail.jpg`
  let draftCreated = false
  try {
    const created = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext('frame-video-categories'))`)
      const [validCategory] = await tx.select({ name: videoCategories.name }).from(videoCategories).where(eq(videoCategories.name, category)).limit(1)
      if (!validCategory) return 'INVALID_CATEGORY'
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${user.id}))`)
      const [recent] = await tx.select({ value: count() }).from(videos).where(and(eq(videos.userId, user.id), gte(videos.createdAt, new Date(Date.now() - 86400000))))
      if (recent.value >= 20) return false
      await tx.insert(videos).values({ id, userId: user.id, title: title.trim(), description: description.trim(), category, mimeType, blobPath: toSupabaseVideoReference(videoPath), thumbnailBlobPath: toSupabaseVideoReference(thumbnailPath), published: false })
      return true
    })
    if (created === 'INVALID_CATEGORY') return Response.json({ error: 'Choose an available video category.' }, { status: 400 })
    if (!created) return Response.json({ error: 'Daily upload limit reached' }, { status: 429 })
    draftCreated = true

    const storage = createVideoStorageAdminClient()
    const [videoUpload, thumbnailUpload] = await Promise.all([
      storage.storage.from(VIDEO_STORAGE_BUCKET).createSignedUploadUrl(videoPath),
      storage.storage.from(VIDEO_STORAGE_BUCKET).createSignedUploadUrl(thumbnailPath),
    ])
    if (videoUpload.error || thumbnailUpload.error || !videoUpload.data?.token || !thumbnailUpload.data?.token) throw new Error('Could not create a secure upload link.')

    return Response.json({
      id,
      endpoint: getResumableUploadEndpoint(),
      video: { path: videoPath, token: videoUpload.data.token },
      thumbnail: { path: thumbnailPath, token: thumbnailUpload.data.token },
    })
  } catch (error) {
    if (draftCreated) {
      try { await db.delete(videos).where(and(eq(videos.id, id), eq(videos.userId, user.id), eq(videos.published, false))) }
      catch (cleanupError) { console.error('Could not remove failed video draft', cleanupError) }
    }
    console.error('Video preparation failed', error)
    return Response.json({ error: 'Could not prepare upload' }, { status: 500 })
  }
}
