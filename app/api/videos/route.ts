import { randomUUID } from 'node:crypto'
import { and, count, eq, gte, inArray, sql } from 'drizzle-orm'
import { authorizeUserMutation, getActiveUser, isVideoAdmin, isVideoPublisher } from '@/lib/access'
import { getActiveVideoAd } from '@/lib/monetization'
import { db } from '@/lib/db'
import { getPublishedVideos, getVideoCategories, videos } from '@/lib/videos'
import { videoCategories } from '@/lib/admin-schema'
import { MAX_VIDEO_SIZE_BYTES, MAX_VIDEO_UPLOADS_PER_DAY, MIN_VIDEO_SIZE_BYTES } from '@/lib/video-upload'
import { createVideoStorageAdminClient, getResumableUploadEndpoint, toSupabaseVideoReference, VIDEO_STORAGE_BUCKET } from '@/lib/video-storage'

export async function GET(request: Request) {
  const result = await getPublishedVideos()
  const viewer = await getActiveUser(request)
  const ad = await getActiveVideoAd(viewer?.id ?? null)
  return Response.json({ ...result, ad }, { status: result.available ? 200 : 503, headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(request: Request) {
  const user = await authorizeUserMutation(request)
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  if (!(await isVideoPublisher(user.id)) && !(await isVideoAdmin(user.id))) return Response.json({ error: 'Approved publisher access is required to upload videos.' }, { status: 403 })

  const categories = await getVideoCategories()
  if (!categories.length) return Response.json({ error: 'Video categories are unavailable.' }, { status: 503 })

  let input: unknown
  try { input = await request.json() } catch { return Response.json({ error: 'Invalid request' }, { status: 400 }) }
  if (!input || typeof input !== 'object') return Response.json({ error: 'Invalid request' }, { status: 400 })

  const record = input as Record<string, unknown>
  const { videos: requestedVideos, description, category } = record
  if ('isShort' in record && typeof record.isShort !== 'boolean') return Response.json({ error: 'Choose a valid video format.' }, { status: 400 })
  const isShort = record.isShort === true
  if (!Array.isArray(requestedVideos) || requestedVideos.length < 1 || requestedVideos.length > MAX_VIDEO_UPLOADS_PER_DAY) {
    return Response.json({ error: `Choose between 1 and ${MAX_VIDEO_UPLOADS_PER_DAY} videos per batch.` }, { status: 400 })
  }
  if (typeof description !== 'string' || description.length > 2000 || typeof category !== 'string' || !categories.includes(category)) {
    return Response.json({ error: 'Invalid video details' }, { status: 400 })
  }

  const requested: { title: string; mimeType: 'video/mp4' | 'video/webm'; fileSize: number }[] = []
  for (const candidate of requestedVideos) {
    if (!candidate || typeof candidate !== 'object') return Response.json({ error: 'Invalid video details' }, { status: 400 })
    const item = candidate as Record<string, unknown>
    if (typeof item.title !== 'string' || !item.title.trim() || item.title.length > 120) {
      return Response.json({ error: 'Each video needs a title of 1–120 characters.' }, { status: 400 })
    }
    if (item.mimeType !== 'video/mp4' && item.mimeType !== 'video/webm') {
      return Response.json({ error: 'Only MP4 and WebM videos are supported.' }, { status: 400 })
    }
    if (typeof item.fileSize !== 'number' || !Number.isSafeInteger(item.fileSize) || item.fileSize < MIN_VIDEO_SIZE_BYTES || item.fileSize > MAX_VIDEO_SIZE_BYTES) {
      return Response.json({ error: 'Each video must be between 2 MB and 50 MB.' }, { status: 400 })
    }
    requested.push({ title: item.title.trim(), mimeType: item.mimeType, fileSize: item.fileSize })
  }

  const drafts = requested.map(({ title, mimeType }) => {
    const id = randomUUID()
    const videoPath = `videos/${id}/video.${mimeType === 'video/mp4' ? 'mp4' : 'webm'}`
    const thumbnailPath = `videos/${id}/thumbnail.jpg`
    return {
      id,
      title,
      description: description.trim(),
      category,
      mimeType,
      videoPath,
      thumbnailPath,
      blobPath: toSupabaseVideoReference(videoPath),
      thumbnailBlobPath: toSupabaseVideoReference(thumbnailPath),
      isShort,
    }
  })

  let draftsCreated = false
  try {
    const created = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext('frame-video-categories'))`)
      const [validCategory] = await tx.select({ name: videoCategories.name }).from(videoCategories).where(eq(videoCategories.name, category)).limit(1)
      if (!validCategory) return 'INVALID_CATEGORY'

      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${user.id}))`)
      const [recent] = await tx.select({ value: count() }).from(videos).where(and(eq(videos.userId, user.id), gte(videos.createdAt, new Date(Date.now() - 86400000))))
      if (recent.value + drafts.length > MAX_VIDEO_UPLOADS_PER_DAY) return 'LIMIT_REACHED'

      await tx.insert(videos).values(drafts.map(({ id, title, description: videoDescription, category: videoCategory, mimeType, blobPath, thumbnailBlobPath, isShort }) => ({
        id,
        userId: user.id,
        title,
        description: videoDescription,
        category: videoCategory,
        mimeType,
        blobPath,
        thumbnailBlobPath,
        isShort,
        published: false,
      })))
      return 'CREATED'
    })

    if (created === 'INVALID_CATEGORY') return Response.json({ error: 'Choose an available video category.' }, { status: 400 })
    if (created === 'LIMIT_REACHED') return Response.json({ error: `This batch would exceed the ${MAX_VIDEO_UPLOADS_PER_DAY}-upload daily limit.` }, { status: 429 })
    draftsCreated = true

    const storage = createVideoStorageAdminClient().storage.from(VIDEO_STORAGE_BUCKET)
    const uploads = await Promise.all(drafts.map(async (draft) => {
      const [videoUpload, thumbnailUpload] = await Promise.all([
        storage.createSignedUploadUrl(draft.videoPath),
        storage.createSignedUploadUrl(draft.thumbnailPath),
      ])
      if (videoUpload.error || thumbnailUpload.error || !videoUpload.data?.token || !thumbnailUpload.data?.token) {
        throw new Error('Could not create a secure upload link.')
      }
      return {
        id: draft.id,
        video: { path: draft.videoPath, token: videoUpload.data.token },
        thumbnail: { path: draft.thumbnailPath, token: thumbnailUpload.data.token },
      }
    }))

    return Response.json({ endpoint: getResumableUploadEndpoint(), uploads })
  } catch (error) {
    if (draftsCreated) {
      try {
        await db.delete(videos).where(and(inArray(videos.id, drafts.map(({ id }) => id)), eq(videos.userId, user.id), eq(videos.published, false)))
      } catch (cleanupError) {
        console.error('Could not remove failed video drafts', cleanupError)
      }
    }
    console.error('Video preparation failed', error)
    return Response.json({ error: 'Could not prepare upload' }, { status: 500 })
  }
}
