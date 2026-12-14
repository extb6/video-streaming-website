import { and, count, desc, eq, gt } from 'drizzle-orm'
import { getAdminUser } from '@/lib/admin-auth'
import { db } from '@/lib/db'
import { authUsers, videoAds, videoAdmins, videoPaymentRequests, videoSubscriptions } from '@/lib/admin-schema'
import { videos } from '@/lib/videos'

export async function GET(request: Request) {
  if (!(await getAdminUser(request))) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const now = new Date()
  const [videoCount, publishedCount, userCount, adminCount, activeAdCount, premiumCount, pendingPaymentCount, latestVideos] = await Promise.all([
    db.select({ value: count() }).from(videos),
    db.select({ value: count() }).from(videos).where(eq(videos.published, true)),
    db.select({ value: count() }).from(authUsers),
    db.select({ value: count() }).from(videoAdmins),
    db.select({ value: count() }).from(videoAds).where(eq(videoAds.status, 'active')),
    db.select({ value: count() }).from(videoSubscriptions).where(and(eq(videoSubscriptions.status, 'active'), gt(videoSubscriptions.currentPeriodEnd, now))),
    db.select({ value: count() }).from(videoPaymentRequests).where(eq(videoPaymentRequests.status, 'pending')),
    db.select({ id: videos.id, title: videos.title, category: videos.category, published: videos.published, createdAt: videos.createdAt, uploader: authUsers.name }).from(videos).leftJoin(authUsers, eq(videos.userId, authUsers.id)).orderBy(desc(videos.createdAt)).limit(6),
  ])
  return Response.json({
    metrics: { videos: videoCount[0]?.value ?? 0, published: publishedCount[0]?.value ?? 0, members: userCount[0]?.value ?? 0, admins: adminCount[0]?.value ?? 0, ads: activeAdCount[0]?.value ?? 0, premium: premiumCount[0]?.value ?? 0, pendingPayments: pendingPaymentCount[0]?.value ?? 0 },
    latestVideos: latestVideos.map((video) => ({ ...video, createdAt: video.createdAt.toISOString() })),
  }, { headers: { 'Cache-Control': 'no-store' } })
}
