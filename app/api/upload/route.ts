import { handleUpload, type HandleUploadBody } from '@vercel/blob/client'
import { and, eq } from 'drizzle-orm'
import { authorizeMutation } from '@/lib/access'
import { db } from '@/lib/db'
import { videos } from '@/lib/videos'
import { MAX_VIDEO_SIZE_BYTES } from '@/lib/video-upload'

export async function POST(request: Request) {
  const user = await authorizeMutation(request)
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    const body = await request.json() as HandleUploadBody
    if (body.type !== 'blob.generate-client-token') return Response.json({ error: 'Invalid request' }, { status: 400 })
    const result = await handleUpload({ request, body, onBeforeGenerateToken: async (pathname) => {
      const [video] = await db.select().from(videos).where(and(eq(videos.blobPath, pathname), eq(videos.userId, user.id), eq(videos.published, false))).limit(1)
      if (!video || Date.now() - video.createdAt.getTime() > 60 * 60 * 1000) throw new Error('Invalid upload')
      return { allowedContentTypes: [video.mimeType], maximumSizeInBytes: MAX_VIDEO_SIZE_BYTES, validUntil: Date.now() + 60 * 60 * 1000, allowOverwrite: false, addRandomSuffix: false }
    } })
    return Response.json(result)
  } catch (error) { console.error('Upload token request failed', error); return Response.json({ error: 'Could not start upload' }, { status: 400 }) }
}
