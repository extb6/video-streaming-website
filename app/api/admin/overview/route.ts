import { count, desc, eq } from 'drizzle-orm'
import { getAdminUser } from '@/lib/admin-auth'
import { db } from '@/lib/db'
import { authUsers, videoAdmins } from '@/lib/admin-schema'
import { videos } from '@/lib/videos'

export async function GET(request: Request) {
  if (!(await getAdminUser(request))) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const [videoCount, publishedCount, userCount, adminCount, latestVideos] = await Promise.all([
    db.select({ value: count() }).from(videos),
    db.select({ value: count() }).from(videos).where(eq(videos.published, true)),
    db.select({ value: count() }).from(authUsers),
    db.select({ value: count() }).from(videoAdmins),
    db.select({ id: videos.id, title: videos.title, category: videos.category, published: videos.published, createdAt: videos.createdAt, uploader: authUsers.name }).from(videos).leftJoin(authUsers, eq(videos.userId, authUsers.id)).orderBy(desc(videos.createdAt)).limit(6),
  ])
  return Response.json({
    metrics: { videos: videoCount[0]?.value ?? 0, published: publishedCount[0]?.value ?? 0, members: userCount[0]?.value ?? 0, admins: adminCount[0]?.value ?? 0 },
    latestVideos: latestVideos.map((video) => ({ ...video, createdAt: video.createdAt.toISOString() })),
  }, { headers: { 'Cache-Control': 'no-store' } })
}
