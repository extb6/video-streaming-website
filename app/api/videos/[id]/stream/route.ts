import { get } from '@vercel/blob'
import { and, eq } from 'drizzle-orm'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { isUserSuspended, isVideoAdmin } from '@/lib/access'
import { getSubscriptionState } from '@/lib/monetization'
import { videos } from '@/lib/videos'

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const isDownload = new URL(request.url).searchParams.get('download') === '1'
  const session = await auth.api.getSession({ headers: request.headers })
  const viewer = session?.user && !(await isUserSuspended(session.user.id)) ? session.user : null
  if (session?.user && !viewer) return new Response('Account unavailable', { status: 403, headers: { 'Cache-Control': 'no-store' } })
  if (isDownload && !viewer) return new Response('Sign in required', { status: 401, headers: { 'Cache-Control': 'no-store' } })
  const [video] = await db.select().from(videos).where(and(eq(videos.id, id), eq(videos.published, true))).limit(1)
  if (!video) return new Response('Not found', { status: 404 })
  if (video.premiumOnly) {
    if (!viewer) return new Response('Premium membership required', { status: 403, headers: { 'Cache-Control': 'private, no-store' } })
    const [isAdmin, subscription] = await Promise.all([isVideoAdmin(viewer.id), getSubscriptionState(viewer.id)])
    if (!isAdmin && subscription.status !== 'active') return new Response('Premium membership required', { status: 403, headers: { 'Cache-Control': 'private, no-store' } })
  }
  const range = isDownload ? null : request.headers.get('range')
  if (range && !/^bytes=\d+-\d*$/.test(range)) return new Response('Invalid range', { status: 416 })
  try {
    const result = await get(video.blobPath, { access: 'private', headers: range ? { Range: range } : undefined })
    if (!result || result.statusCode !== 200) return new Response('Not found', { status: 404 })
    const privateContent = isDownload || video.premiumOnly
    const responseHeaders = new Headers({ 'Content-Type': video.mimeType, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': privateContent ? 'private, no-store' : 'public, max-age=3600', 'Accept-Ranges': 'bytes' })
    if (isDownload) responseHeaders.set('Content-Disposition', `attachment; filename="video-${id}.${video.mimeType === 'video/webm' ? 'webm' : 'mp4'}"`)
    for (const name of ['content-length', 'content-range', 'etag']) { const value = result.headers.get(name); if (value) responseHeaders.set(name, value) }
    return new Response(result.stream, { status: result.headers.has('content-range') ? 206 : 200, headers: responseHeaders })
  } catch (error) { console.error('Video streaming failed', error); return new Response('Video unavailable', { status: range ? 416 : 503 }) }
}
