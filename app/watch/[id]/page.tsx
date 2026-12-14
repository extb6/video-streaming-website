import { and, eq } from 'drizzle-orm'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { WatchPlayer } from '@/components/watch-player'
import { VideoAd } from '@/components/video-ad'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { videoWatchHistory } from '@/lib/admin-schema'
import { getActiveVideoAd } from '@/lib/monetization'
import { videos } from '@/lib/videos'

export default async function WatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const [video] = await db.select({ id: videos.id, title: videos.title, description: videos.description, category: videos.category }).from(videos).where(and(eq(videos.id, id), eq(videos.published, true))).limit(1)
  if (!video) notFound()
  const session = await auth.api.getSession({ headers: await headers() })
  const [ad, history] = await Promise.all([
    getActiveVideoAd(session?.user?.id ?? null),
    session?.user ? db.select({ position: videoWatchHistory.lastPositionSeconds }).from(videoWatchHistory).where(and(eq(videoWatchHistory.userId, session.user.id), eq(videoWatchHistory.videoId, video.id))).limit(1) : Promise.resolve([]),
  ])
  return <main className="watch-page"><a className="back-link" href="/">← Back to discover</a><WatchPlayer videoId={video.id} initialPosition={history[0]?.position ?? 0} /><div className="watch-details"><span className="section-kicker">{video.category}</span><h1>{video.title}</h1><p>{video.description}</p></div><VideoAd ad={ad} /></main>
}
