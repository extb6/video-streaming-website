import { count, desc, eq } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import { authorizeMutation } from '@/lib/access'
import { getAdminUser } from '@/lib/admin-auth'
import { db } from '@/lib/db'
import { authUsers, videoComments } from '@/lib/admin-schema'
import { videos } from '@/lib/videos'

const replyAuthor = alias(authUsers, 'reply_author')

export async function GET(request: Request) {
  const admin = await getAdminUser(request)
  if (!admin) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const rawOffset = Number(new URL(request.url).searchParams.get('offset') ?? 0)
  const offset = Number.isSafeInteger(rawOffset) && rawOffset >= 0 ? Math.min(rawOffset, 1000000) : 0
  const [rows, totals] = await Promise.all([db.select({
    id: videoComments.id,
    videoId: videoComments.videoId,
    videoTitle: videos.title,
    body: videoComments.body,
    author: authUsers.name,
    authorImage: authUsers.image,
    createdAt: videoComments.createdAt,
    adminReply: videoComments.adminReply,
    adminReplyBy: replyAuthor.name,
    adminReplyImage: replyAuthor.image,
    adminReplyAt: videoComments.adminReplyAt,
  }).from(videoComments)
    .leftJoin(videos, eq(videoComments.videoId, videos.id))
    .leftJoin(authUsers, eq(videoComments.userId, authUsers.id))
    .leftJoin(replyAuthor, eq(videoComments.adminReplyBy, replyAuthor.id))
    .orderBy(desc(videoComments.createdAt))
    .limit(100)
    .offset(offset),
    db.select({ value: count() }).from(videoComments),
  ])
  const total = totals[0]?.value ?? 0

  return Response.json({ comments: rows.map((comment) => ({
    ...comment,
    author: comment.author || 'cursory.click member',
    videoTitle: comment.videoTitle || 'Video unavailable',
    createdAt: comment.createdAt.toISOString(),
    adminReplyBy: comment.adminReplyBy || null,
    adminReplyAt: comment.adminReplyAt?.toISOString() ?? null,
  })), total, hasMore: offset + rows.length < total, nextOffset: offset + rows.length }, { headers: { 'Cache-Control': 'private, no-store' } })
}

export async function POST(request: Request) {
  const admin = await authorizeMutation(request)
  if (!admin) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  let input: unknown
  try { input = await request.json() } catch { return Response.json({ error: 'Invalid request.' }, { status: 400 }) }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return Response.json({ error: 'Invalid request.' }, { status: 400 })

  const values = input as Record<string, unknown>
  const commentId = typeof values.commentId === 'string' ? values.commentId.trim() : ''
  const reply = typeof values.reply === 'string' ? values.reply.trim() : null
  if (!commentId || reply === null || reply.length > 2000) {
    return Response.json({ error: 'Replies must be 2,000 characters or fewer.' }, { status: 400 })
  }

  const [comment] = await db.select({ id: videoComments.id }).from(videoComments).where(eq(videoComments.id, commentId)).limit(1)
  if (!comment) return Response.json({ error: 'Comment not found.' }, { status: 404 })

  const repliedAt = reply ? new Date() : null
  await db.update(videoComments).set({
    adminReply: reply || null,
    adminReplyBy: reply ? admin.id : null,
    adminReplyAt: repliedAt,
  }).where(eq(videoComments.id, commentId))

  return Response.json({ success: true, repliedAt: repliedAt?.toISOString() ?? null })
}

