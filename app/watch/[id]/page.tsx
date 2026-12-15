import { and, desc, eq, ne, sql } from 'drizzle-orm'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { BadgeCheck, LockKeyhole, Play } from 'lucide-react'
import { WatchPlayer } from '@/components/watch-player'
import { VideoActions } from '@/components/video-actions'
import { VideoComments } from '@/components/video-comments'
import { UserAvatar } from '@/components/user-avatar'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { isUserSuspended, isVideoAdmin } from '@/lib/access'
import { authUsers, videoAdmins, videoPublishers, videoWatchHistory } from '@/lib/admin-schema'
import { getActiveVideoAd, getSubscriptionState } from '@/lib/monetization'
import { getVideoCommentCounts, getVideoReactionCounts, videos } from '@/lib/videos'

export default async function WatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const [video] = await db.select({
    id: videos.id,
    title: videos.title,
    description: videos.description,
    category: videos.category,
    premiumOnly: videos.premiumOnly,
    isShort: videos.isShort,
    viewCount: videos.viewCount,
    publisherName: authUsers.name,
    publisherAvatarUrl: authUsers.image,
    verifiedPublisherId: videoAdmins.userId,
    approvedPublisherId: videoPublishers.userId,
  }).from(videos)
    .leftJoin(authUsers, eq(videos.userId, authUsers.id))
    .leftJoin(videoAdmins, eq(videos.userId, videoAdmins.userId))
    .leftJoin(videoPublishers, eq(videos.userId, videoPublishers.userId))
    .where(and(eq(videos.id, id), eq(videos.published, true)))
    .limit(1)
  if (!video) notFound()

  const session = await auth.api.getSession({ headers: await headers() })
  if (session?.user && await isUserSuspended(session.user.id)) return <main className="watch-page"><h1>Account unavailable</h1><p>Please contact the site administrator if you believe this is a mistake.</p></main>
  const viewerId = session?.user?.id ?? null
  const isAdmin = viewerId ? await isVideoAdmin(viewerId) : false
  const subscription = viewerId ? await getSubscriptionState(viewerId) : null
  const hasPremium = isAdmin || subscription?.status === 'active'
  if (video.premiumOnly && !hasPremium) return <main className="watch-page"><a className="back-link" href="/">← Back to discover</a><section className="premium-gate"><span className="section-kicker">PREMIUM VIDEO</span><h1>{video.title}</h1><p>This title is reserved for cursory.click Premium members.</p><Link className="admin-primary-link" href={viewerId ? '/account/subscription' : `/sign-in?redirectTo=${encodeURIComponent(`/watch/${video.id}`)}`}>{viewerId ? 'Explore Premium' : 'Sign in to continue'}</Link></section><div className="similar-categories"><h2>Explore more in {video.category}</h2><Link className="filter" href={`/?category=${encodeURIComponent(video.category)}#videos`}>{video.category}</Link></div></main>

  await db.update(videos).set({ viewCount: sql`${videos.viewCount} + 1` }).where(eq(videos.id, video.id))
  const [ad, history, related] = await Promise.all([
    isAdmin ? Promise.resolve(null) : getActiveVideoAd(viewerId),
    viewerId ? db.select({ position: videoWatchHistory.lastPositionSeconds }).from(videoWatchHistory).where(and(eq(videoWatchHistory.userId, viewerId), eq(videoWatchHistory.videoId, video.id))).limit(1) : Promise.resolve([]),
    db.select({ id: videos.id, title: videos.title, category: videos.category, isShort: videos.isShort, premiumOnly: videos.premiumOnly, viewCount: videos.viewCount, createdAt: videos.createdAt, thumbnailBlobPath: videos.thumbnailBlobPath, publisherName: authUsers.name, publisherAvatarUrl: authUsers.image, verifiedPublisherId: videoAdmins.userId, approvedPublisherId: videoPublishers.userId }).from(videos)
      .leftJoin(authUsers, eq(videos.userId, authUsers.id))
      .leftJoin(videoAdmins, eq(videos.userId, videoAdmins.userId))
      .leftJoin(videoPublishers, eq(videos.userId, videoPublishers.userId))
      .where(and(eq(videos.published, true), ne(videos.id, video.id)))
      .orderBy(desc(videos.createdAt))
      .limit(30),
  ])
  const [reactionCounts, commentCounts] = await Promise.all([
    getVideoReactionCounts(related.map((item) => item.id)),
    getVideoCommentCounts(related.map((item) => item.id)),
  ])
  const recommendations = [...related]
    .sort((a, b) => Number(b.category === video.category) - Number(a.category === video.category))
    .slice(0, 6)
    .map((item) => ({
      ...item,
      ...(reactionCounts.get(item.id) ?? { likes: 0, dislikes: 0 }),
      publisherName: item.publisherName || 'cursory.click creator',
      publisherAvatarUrl: item.publisherAvatarUrl,
      isVerifiedPublisher: Boolean(item.verifiedPublisherId || item.approvedPublisherId),
      commentCount: commentCounts.get(item.id) ?? 0,
      thumbnailUrl: item.thumbnailBlobPath ? `/api/videos/${item.id}/thumbnail` : null,
      createdAt: item.createdAt.toISOString(),
    }))
  const categories = [...new Set(recommendations.map((item) => item.category))]
  const commentCountsForVideo = await getVideoCommentCounts([video.id])

  return <main className="watch-page">
    <a className="back-link" href="/">← Back to discover</a>
    <div className="watch-layout">
      <div className="watch-primary">
        <WatchPlayer videoId={video.id} initialPosition={history[0]?.position ?? 0} isShort={video.isShort} ad={ad} />
        <VideoActions videoId={video.id} title={video.title} commentCount={commentCountsForVideo.get(video.id) ?? 0} commentsHref="#comments" />
        <div className="watch-details">
          <span className="section-kicker">{video.category}{video.isShort ? ' · SHORT' : ''}</span>
          <h1>{video.title}</h1>
          <p className="watch-publisher"><UserAvatar imageUrl={video.publisherAvatarUrl} name={video.publisherName || 'cursory.click creator'} className="watch-publisher-avatar" />Published by <strong>{video.publisherName || 'cursory.click creator'}</strong>{(video.verifiedPublisherId || video.approvedPublisherId) && <BadgeCheck aria-label="Verified publisher" size={17} />}</p>
          <p>{video.description}</p>
          <div className="watch-metadata"><span>{(video.viewCount + 1).toLocaleString()} views</span>{video.premiumOnly && <span className="video-premium-label"><LockKeyhole size={13} /> Premium</span>}</div>
        </div>
      </div>
      <aside className="watch-recommendations" aria-label="Recommended videos">
        <div className="browse-heading"><div><span className="section-kicker">KEEP DISCOVERING</span><h2>Recommended for you</h2></div></div>
        {recommendations.length ? <div className="video-grid watch-recommendation-grid">{recommendations.map((item) => <article className={`video-card${item.isShort ? ' short-video-card' : ''}`} key={item.id}>
          <Link href={`/watch/${item.id}`}>
            <div className="video-card-art">{item.thumbnailUrl ? <img src={item.thumbnailUrl} alt="" loading="lazy" /> : <video src={`/api/videos/${item.id}/stream#t=0.1`} preload="metadata" muted playsInline tabIndex={-1} aria-hidden="true" />}{item.isShort && <span className="video-short-label">SHORT</span>}<span className="video-play"><Play size={20} fill="currentColor" /></span></div>
            <div className="video-card-body"><UserAvatar imageUrl={item.publisherAvatarUrl} name={item.publisherName} className="video-publisher-avatar" /><div><h3>{item.title}</h3><p className="video-publisher">{item.publisherName}{item.isVerifiedPublisher && <BadgeCheck aria-label="Verified publisher" size={14} />}</p><p>{item.category} · {item.viewCount.toLocaleString()} views</p></div></div>
          </Link>
          <VideoActions videoId={item.id} title={item.title} commentCount={item.commentCount} commentsHref={`/watch/${item.id}#comments`} />
        </article>)}</div> : <p className="admin-footnote">More videos will appear here as the catalog grows.</p>}
      </aside>
    </div>
    <VideoComments videoId={video.id} />
    {categories.length > 0 && <section className="similar-categories"><h2>Explore similar categories</h2><div className="filters">{categories.map((category) => <Link key={category} className="filter" href={`/?category=${encodeURIComponent(category)}#videos`}>{category}</Link>)}</div></section>}
  </main>
}
