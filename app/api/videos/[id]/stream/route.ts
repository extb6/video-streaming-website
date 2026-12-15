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
    const supabasePath = toSupabaseVideoPath(video.blobPath)
    let body: ReadableStream<Uint8Array> | null
    let sourceHeaders: Pick<Headers, 'get' | 'has'>

    if (supabasePath) {
      const storage = createVideoStorageAdminClient().storage.from(VIDEO_STORAGE_BUCKET)
      const { data, error } = await storage.createSignedUrl(supabasePath, 60)
      if (error || !data?.signedUrl) return new Response('Not found', { status: 404 })
      const source = await fetch(data.signedUrl, { headers: range ? { Range: range } : undefined, cache: 'no-store' })
      if (!source.ok && source.status !== 206) return new Response('Video unavailable', { status: source.status === 404 ? 404 : 503 })
      body = source.body
      sourceHeaders = source.headers
    } else {
      const result = await get(video.blobPath, { access: 'private', headers: range ? { Range: range } : undefined })
      if (!result || result.statusCode !== 200) return new Response('Not found', { status: 404 })
      body = result.stream
      sourceHeaders = result.headers
    }

    if (!body) return new Response('Video unavailable', { status: 503 })
    const privateContent = isDownload || video.premiumOnly
    const responseHeaders = new Headers({ 'Content-Type': video.mimeType, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': privateContent ? 'private, no-store' : 'public, max-age=3600', 'Accept-Ranges': 'bytes' })
    if (isDownload) responseHeaders.set('Content-Disposition', `attachment; filename="video-${id}.${video.mimeType === 'video/webm' ? 'webm' : 'mp4'}"`)
    for (const name of ['content-length', 'content-range', 'etag']) { const value = sourceHeaders.get(name); if (value) responseHeaders.set(name, value) }
    return new Response(body, { status: sourceHeaders.has('content-range') ? 206 : 200, headers: responseHeaders })
  } catch (error) { console.error('Video streaming failed', error); return new Response('Video unavailable', { status: range ? 416 : 503 }) }
}
