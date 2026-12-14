import { get } from '@vercel/blob'
import { and, eq } from 'drizzle-orm'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { isUserSuspended, isVideoAdmin } from '@/lib/access'
import { getSubscriptionState } from '@/lib/monetization'
import { videos } from '@/lib/videos'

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
    const result = await get(video.thumbnailBlobPath, { access: 'private' })
    if (!result || result.statusCode !== 200) return new Response('Not found', { status: 404 })
    return new Response(result.stream, { headers: { 'Content-Type': 'image/jpeg', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': video.premiumOnly ? 'private, no-store' : 'public, max-age=3600' } })
  } catch (error) {
    console.error('Thumbnail delivery failed', error)
    return new Response('Thumbnail unavailable', { status: 503 })
  }
}
