import { head } from '@vercel/blob'
import { and, eq } from 'drizzle-orm'
import { authorizeMutation } from '@/lib/access'
import { db } from '@/lib/db'
import { videos } from '@/lib/videos'
import { MAX_VIDEO_SIZE_BYTES, MIN_VIDEO_SIZE_BYTES } from '@/lib/video-upload'
import { createVideoStorageAdminClient, toSupabaseVideoPath, VIDEO_STORAGE_BUCKET } from '@/lib/video-storage'

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await authorizeMutation(request)
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  const [video] = await db.select().from(videos).where(and(eq(videos.id, id), eq(videos.userId, user.id))).limit(1)
  if (!video) return Response.json({ error: 'Not found' }, { status: 404 })
  if (video.published) return Response.json({ success: true })
  try {
    const videoPath = toSupabaseVideoPath(video.blobPath)
    if (videoPath) {
      const storage = createVideoStorageAdminClient().storage.from(VIDEO_STORAGE_BUCKET)
      const { data, error } = await storage.info(videoPath)
      const metadata = data?.metadata as { mimetype?: string; size?: number | string; contentLength?: number | string } | null
      const size = Number(metadata?.size ?? metadata?.contentLength)
      if (error || !metadata || metadata.mimetype !== video.mimeType || !Number.isFinite(size) || size < MIN_VIDEO_SIZE_BYTES || size > MAX_VIDEO_SIZE_BYTES) return Response.json({ error: 'Invalid video' }, { status: 400 })

      const thumbnailPath = toSupabaseVideoPath(video.thumbnailBlobPath)
      if (thumbnailPath) {
        const { data: thumbnailData, error: thumbnailError } = await storage.info(thumbnailPath)
        const thumbnailMetadata = thumbnailData?.metadata as { mimetype?: string; size?: number | string; contentLength?: number | string } | null
        const thumbnailSize = Number(thumbnailMetadata?.size ?? thumbnailMetadata?.contentLength)
        if (thumbnailError || !thumbnailMetadata || thumbnailMetadata.mimetype !== 'image/jpeg' || !Number.isFinite(thumbnailSize) || thumbnailSize <= 0 || thumbnailSize > 5 * 1024 * 1024) return Response.json({ error: 'Invalid thumbnail' }, { status: 400 })
      }
    } else {
      const blob = await head(video.blobPath)
      if (blob.pathname !== video.blobPath || blob.contentType !== video.mimeType || blob.size < MIN_VIDEO_SIZE_BYTES || blob.size > MAX_VIDEO_SIZE_BYTES) return Response.json({ error: 'Invalid video' }, { status: 400 })
      if (video.thumbnailBlobPath) {
        const thumbnail = await head(video.thumbnailBlobPath)
        if (thumbnail.pathname !== video.thumbnailBlobPath || thumbnail.contentType !== 'image/jpeg' || thumbnail.size <= 0 || thumbnail.size > 5 * 1024 * 1024) return Response.json({ error: 'Invalid thumbnail' }, { status: 400 })
      }
    }
    await db.update(videos).set({ published: true }).where(and(eq(videos.id, id), eq(videos.userId, user.id)))
    return Response.json({ success: true })
  } catch (error) { console.error('Publishing failed', error); return Response.json({ error: 'Could not publish video' }, { status: 400 }) }
}
