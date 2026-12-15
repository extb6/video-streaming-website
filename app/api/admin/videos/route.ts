import { desc, eq } from 'drizzle-orm'
import { getAdminUser } from '@/lib/admin-auth'
import { db } from '@/lib/db'
import { authUsers, videoCategories } from '@/lib/admin-schema'
import { videos } from '@/lib/videos'

export async function GET(request: Request) {
  if (!(await getAdminUser(request))) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const [rows, categoryRows] = await Promise.all([
    db.select({ id: videos.id, title: videos.title, description: videos.description, category: videos.category, createdAt: videos.createdAt, published: videos.published, premiumOnly: videos.premiumOnly, isShort: videos.isShort, viewCount: videos.viewCount, uploader: authUsers.name }).from(videos).leftJoin(authUsers, eq(videos.userId, authUsers.id)).orderBy(desc(videos.createdAt)).limit(200),
    db.select({ name: videoCategories.name }).from(videoCategories).orderBy(videoCategories.name),
  ])
  return Response.json({ videos: rows.map((video) => ({ ...video, createdAt: video.createdAt.toISOString() })), categories: categoryRows.map(({ name }) => name) }, { headers: { 'Cache-Control': 'no-store' } })
}
