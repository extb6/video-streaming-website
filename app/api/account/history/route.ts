import { and, desc, eq } from 'drizzle-orm'
import { authorizeUserMutation } from '@/lib/access'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { videoWatchHistory } from '@/lib/admin-schema'
import { videos } from '@/lib/videos'

export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const history = await db.select({
    videoId: videoWatchHistory.videoId,
    title: videos.title,
    category: videos.category,
    description: videos.description,
    lastPositionSeconds: videoWatchHistory.lastPositionSeconds,
    watchedAt: videoWatchHistory.watchedAt,
  }).from(videoWatchHistory).innerJoin(videos, eq(videoWatchHistory.videoId, videos.id))
    .where(eq(videoWatchHistory.userId, session.user.id)).orderBy(desc(videoWatchHistory.watchedAt)).limit(100)
  return Response.json({ history: history.map((item) => ({ ...item, watchedAt: item.watchedAt.toISOString() })) }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(request: Request) {
  const user = await authorizeUserMutation(request)
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  let input: unknown
  try { input = await request.json() } catch { return Response.json({ error: 'Invalid request' }, { status: 400 }) }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return Response.json({ error: 'Invalid request' }, { status: 400 })
  const { videoId, lastPositionSeconds } = input as Record<string, unknown>
  if (typeof videoId !== 'string' || videoId.length < 1 || videoId.length > 100 || typeof lastPositionSeconds !== 'number' || !Number.isInteger(lastPositionSeconds) || lastPositionSeconds < 0 || lastPositionSeconds > 86400) {
    return Response.json({ error: 'Invalid playback position' }, { status: 400 })
  }
  const [video] = await db.select({ id: videos.id }).from(videos).where(and(eq(videos.id, videoId), eq(videos.published, true))).limit(1)
  if (!video) return Response.json({ error: 'Video not found' }, { status: 404 })
  await db.insert(videoWatchHistory).values({ userId: user.id, videoId, lastPositionSeconds: lastPositionSeconds as number, watchedAt: new Date() })
    .onConflictDoUpdate({ target: [videoWatchHistory.userId, videoWatchHistory.videoId], set: { lastPositionSeconds: lastPositionSeconds as number, watchedAt: new Date() } })
  return Response.json({ success: true })
}

export async function DELETE(request: Request) {
  const user = await authorizeUserMutation(request)
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  await db.delete(videoWatchHistory).where(eq(videoWatchHistory.userId, user.id))
  return Response.json({ success: true })
}
