import { get } from '@vercel/blob'
import { and, eq } from 'drizzle-orm'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { isUserSuspended, isVideoAdmin } from '@/lib/access'
import { getSubscriptionState } from '@/lib/monetization'
import { videos } from '@/lib/videos'
import { createVideoStorageAdminClient, toSupabaseVideoPath, VIDEO_STORAGE_BUCKET } from '@/lib/video-storage'

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const [video] = await db.select({ thumbnailBlobPath: videos.thumbnailBlobPath, premiumOnly: videos.premiumOnly }).from(videos).where(and(eq(videos.id, id), eq(videos.published, true))).limit(1)
  if (!video?.thumbnailBlobPath) return new Response('Not found', { status: 404 })
  if (video.premiumOnly) {
    const session = await auth.api.getSession({ headers: request.headers })
    if (!session?.user || await isUserSuspended(session.user.id)) return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'private, no-store' } })
    const [admin, subscription] = await Promise.all([isVideoAdmin(session.user.id), getSubscriptionState(session.user.id)])
    if (!admin && subscription.status !== 'active') return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'private, no-store' } })
  }
  try {
    const supabasePath = toSupabaseVideoPath(video.thumbnailBlobPath)
    let body: ReadableStream<Uint8Array> | null
    if (supabasePath) {
      const { data, error } = await createVideoStorageAdminClient().storage.from(VIDEO_STORAGE_BUCKET).createSignedUrl(supabasePath, 60)
      if (error || !data?.signedUrl) return new Response('Not found', { status: 404 })
      const source = await fetch(data.signedUrl, { cache: 'no-store' })
      if (!source.ok) return new Response('Not found', { status: source.status === 404 ? 404 : 503 })
      body = source.body
    } else {
      const result = await get(video.thumbnailBlobPath, { access: 'private' })
      if (!result || result.statusCode !== 200) return new Response('Not found', { status: 404 })
      body = result.stream
    }
    if (!body) return new Response('Thumbnail unavailable', { status: 503 })
    return new Response(body, { headers: { 'Content-Type': 'image/jpeg', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': video.premiumOnly ? 'private, no-store' : 'public, max-age=3600' } })
  } catch (error) {
    console.error('Thumbnail delivery failed', error)
    return new Response('Thumbnail unavailable', { status: 503 })
  }
}
