import { del, list } from '@vercel/blob'
import { and, eq } from 'drizzle-orm'
import { authorizeMutation } from '@/lib/access'
import { db } from '@/lib/db'
import { videoCategories } from '@/lib/admin-schema'
import { videos } from '@/lib/videos'

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await authorizeMutation(request))) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  let input: unknown
  try { input = await request.json() } catch { return Response.json({ error: 'Invalid request' }, { status: 400 }) }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return Response.json({ error: 'Invalid request' }, { status: 400 })
  const body = input as Record<string, unknown>
  const update: { title?: string; description?: string; category?: string; published?: boolean; premiumOnly?: boolean } = {}
  if ('title' in body) {
    if (typeof body.title !== 'string' || !body.title.trim() || body.title.length > 120) return Response.json({ error: 'Title must be 1–120 characters.' }, { status: 400 })
    update.title = body.title.trim()
  }
  if ('description' in body) {
    if (typeof body.description !== 'string' || body.description.length > 2000) return Response.json({ error: 'Description must be at most 2,000 characters.' }, { status: 400 })
    update.description = body.description.trim()
  }
  if ('category' in body) {
    if (typeof body.category !== 'string') return Response.json({ error: 'Choose a valid category.' }, { status: 400 })
    const [category] = await db.select({ name: videoCategories.name }).from(videoCategories).where(eq(videoCategories.name, body.category)).limit(1)
    if (!category) return Response.json({ error: 'Choose a valid category.' }, { status: 400 })
    update.category = category.name
  }
  if ('published' in body) {
    if (typeof body.published !== 'boolean') return Response.json({ error: 'Published must be true or false.' }, { status: 400 })
    update.published = body.published
  }
  if ('premiumOnly' in body) {
    if (typeof body.premiumOnly !== 'boolean') return Response.json({ error: 'Premium access must be true or false.' }, { status: 400 })
    update.premiumOnly = body.premiumOnly
  }
  if (!Object.keys(update).length) return Response.json({ error: 'No editable fields provided.' }, { status: 400 })
  const [updated] = await db.update(videos).set(update).where(eq(videos.id, id)).returning({ id: videos.id })
  if (!updated) return Response.json({ error: 'Video not found.' }, { status: 404 })
  return Response.json({ success: true })
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await authorizeMutation(request))) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  const [video] = await db.select({ id: videos.id, blobPath: videos.blobPath, thumbnailBlobPath: videos.thumbnailBlobPath }).from(videos).where(eq(videos.id, id)).limit(1)
  if (!video) return Response.json({ error: 'Video not found.' }, { status: 404 })
  await db.update(videos).set({ published: false }).where(eq(videos.id, id))
  try {
    const { blobs } = await list({ prefix: video.blobPath, limit: 2 })
    const storedBlob = blobs.find((blob) => blob.pathname === video.blobPath)
    if (storedBlob) await del(storedBlob.url)
    if (video.thumbnailBlobPath) {
      const { blobs: thumbnails } = await list({ prefix: video.thumbnailBlobPath, limit: 2 })
      const thumbnail = thumbnails.find((blob) => blob.pathname === video.thumbnailBlobPath)
      if (thumbnail) await del(thumbnail.url)
    }
  } catch (error) {
    console.error('Could not remove video file', error)
    return Response.json({ error: 'The video file could not be removed. The video is unpublished; try again.' }, { status: 502 })
  }
  await db.delete(videos).where(and(eq(videos.id, id), eq(videos.blobPath, video.blobPath)))
  return Response.json({ success: true })
}
