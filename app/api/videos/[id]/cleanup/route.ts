import { del, list } from '@vercel/blob'
import { and, eq } from 'drizzle-orm'
import { authorizeMutation } from '@/lib/access'
import { db } from '@/lib/db'
import { videos } from '@/lib/videos'

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await authorizeMutation(request)
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params
  const [video] = await db.select().from(videos).where(and(eq(videos.id, id), eq(videos.userId, user.id), eq(videos.published, false))).limit(1)
  if (!video) return Response.json({ error: 'Upload draft not found' }, { status: 404 })

  try {
    const paths = [video.blobPath, ...(video.thumbnailBlobPath ? [video.thumbnailBlobPath] : [])]
    const existingPaths = await Promise.all(paths.map(async (pathname) => {
      const { blobs } = await list({ prefix: pathname, limit: 2 })
      return blobs.some((blob) => blob.pathname === pathname) ? pathname : null
    }))
    const blobsToDelete = existingPaths.filter((pathname): pathname is string => pathname !== null)
    if (blobsToDelete.length) await del(blobsToDelete)

    await db.delete(videos).where(and(eq(videos.id, id), eq(videos.userId, user.id), eq(videos.published, false)))
    return Response.json({ success: true })
  } catch (error) {
    console.error('Upload cleanup failed', error)
    return Response.json({ error: 'Could not clean up upload draft' }, { status: 500 })
  }
}
