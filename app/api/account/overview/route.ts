import { desc, eq } from 'drizzle-orm'
import { getActiveUser } from '@/lib/access'
import { db } from '@/lib/db'
import { videoKycSubmissions, videoWallets, videoWatchHistory } from '@/lib/admin-schema'
import { videos } from '@/lib/videos'
import { getPaymentSettings, getSubscriptionState } from '@/lib/monetization'

export async function GET(request: Request) {
  const user = await getActiveUser(request)
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const [subscription, wallets, recentHistory, kycRows, paymentSettings] = await Promise.all([
    getSubscriptionState(user.id),
    db.select({ balanceCents: videoWallets.balanceCents }).from(videoWallets).where(eq(videoWallets.userId, user.id)).limit(1),
    db.select({
      videoId: videoWatchHistory.videoId,
      title: videos.title,
      category: videos.category,
      lastPositionSeconds: videoWatchHistory.lastPositionSeconds,
      watchedAt: videoWatchHistory.watchedAt,
    }).from(videoWatchHistory).innerJoin(videos, eq(videoWatchHistory.videoId, videos.id))
      .where(eq(videoWatchHistory.userId, user.id)).orderBy(desc(videoWatchHistory.watchedAt)).limit(5),
    db.select({ status: videoKycSubmissions.status }).from(videoKycSubmissions).where(eq(videoKycSubmissions.userId, user.id)).limit(1),
    getPaymentSettings(),
  ])

  return Response.json({
    user: { id: user.id, name: user.name, email: user.email },
    subscription,
    kycStatus: kycRows[0]?.status ?? null,
    balanceCents: wallets[0]?.balanceCents ?? 0,
    currency: paymentSettings.currency.trim(),
    recentHistory: recentHistory.map((item) => ({ ...item, watchedAt: item.watchedAt.toISOString() })),
  }, { headers: { 'Cache-Control': 'no-store' } })
}
