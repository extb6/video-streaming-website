import { and, desc, eq } from 'drizzle-orm'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { videoWatchHistory } from '@/lib/admin-schema'
import { videos } from '@/lib/videos'
import { getSubscriptionState } from '@/lib/monetization'

export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const [subscription, recentHistory] = await Promise.all([
    getSubscriptionState(session.user.id),
    db.select({
      videoId: videoWatchHistory.videoId,
      title: videos.title,
      category: videos.category,
      lastPositionSeconds: videoWatchHistory.lastPositionSeconds,
      watchedAt: videoWatchHistory.watchedAt,
    }).from(videoWatchHistory).innerJoin(videos, eq(videoWatchHistory.videoId, videos.id))
      .where(eq(videoWatchHistory.userId, session.user.id)).orderBy(desc(videoWatchHistory.watchedAt)).limit(5),
  ])

  return Response.json({
    user: { id: session.user.id, name: session.user.name, email: session.user.email },
    subscription,
    recentHistory: recentHistory.map((item) => ({ ...item, watchedAt: item.watchedAt.toISOString() })),
  }, { headers: { 'Cache-Control': 'no-store' } })
}
