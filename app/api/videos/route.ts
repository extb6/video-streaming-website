import { randomUUID } from 'node:crypto'
import { and, count, eq, gte, sql } from 'drizzle-orm'
import { authorizeMutation } from '@/lib/access'
import { db } from '@/lib/db'
import { getPublishedVideos, videos } from '@/lib/videos'

export async function GET() {
  const result = await getPublishedVideos()
  return Response.json(result, { status: result.available ? 200 : 503, headers: { 'Cache-Control': 'no-store' } })
}

const categories = ['Film', 'Travel', 'Music', 'Art & design', 'Stories']
export async function POST(request: Request) {
  const user = await authorizeMutation(request)
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  let input: unknown
  try { input = await request.json() } catch { return Response.json({ error: 'Invalid request' }, { status: 400 }) }
  if (!input || typeof input !== 'object') return Response.json({ error: 'Invalid request' }, { status: 400 })
  const { title, description, category, mimeType } = input as Record<string, unknown>
  if (typeof title !== 'string' || !title.trim() || title.length > 120 || typeof description !== 'string' || description.length > 2000 || typeof category !== 'string' || !categories.includes(category) || (mimeType !== 'video/mp4' && mimeType !== 'video/webm')) return Response.json({ error: 'Invalid video details' }, { status: 400 })
  const id = randomUUID()
  const pathname = `videos/${id}.${mimeType === 'video/mp4' ? 'mp4' : 'webm'}`
  try {
    const created = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${user.id}))`)
      const [recent] = await tx.select({ value: count() }).from(videos).where(and(eq(videos.userId, user.id), gte(videos.createdAt, new Date(Date.now() - 86400000))))
      if (recent.value >= 20) return false
      await tx.insert(videos).values({ id, userId: user.id, title: title.trim(), description: description.trim(), category, mimeType, blobPath: pathname, published: false })
      return true
    })
    if (!created) return Response.json({ error: 'Daily upload limit reached' }, { status: 429 })
    return Response.json({ id, pathname })
  } catch (error) { console.error('Video preparation failed', error); return Response.json({ error: 'Could not prepare upload' }, { status: 500 }) }
}
