import { randomUUID } from 'node:crypto'
import { and, count, desc, eq } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import { authorizeUserMutation, getActiveUser, isVideoAdmin } from '@/lib/access'
import { getSubscriptionState } from '@/lib/monetization'
import { db } from '@/lib/db'
import { authUsers, videoComments } from '@/lib/admin-schema'
import { videos } from '@/lib/videos'

const replyAuthor = alias(authUsers, 'public_comment_reply_author')

async function canViewPremiumVideo(userId: string | null, premiumOnly: boolean) {
  if (!premiumOnly) return true
  if (!userId) return false
  const [admin, subscription] = await Promise.all([isVideoAdmin(userId), getSubscriptionState(userId)])
  return admin || subscription.status === 'active'
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const [video] = await db.select({ id: videos.id, premiumOnly: videos.premiumOnly }).from(videos).where(and(eq(videos.id, id), eq(videos.published, true))).limit(1)
  if (!video) return Response.json({ error: 'Video not found.' }, { status: 404 })
  const user = await getActiveUser(request)
  if (!(await canViewPremiumVideo(user?.id ?? null, video.premiumOnly))) return Response.json({ error: 'Premium membership required.' }, { status: 403, headers: { 'Cache-Control': 'private, no-store' } })
  const [comments, totals] = await Promise.all([
    db.select({ id: videoComments.id, body: videoComments.body, author: authUsers.name, authorImage: authUsers.image, createdAt: videoComments.createdAt, adminReply: videoComments.adminReply, adminReplyBy: replyAuthor.name, adminReplyImage: replyAuthor.image, adminReplyAt: videoComments.adminReplyAt }).from(videoComments).leftJoin(authUsers, eq(videoComments.userId, authUsers.id)).leftJoin(replyAuthor, eq(videoComments.adminReplyBy, replyAuthor.id)).where(eq(videoComments.videoId, id)).orderBy(desc(videoComments.createdAt)).limit(50),
    db.select({ value: count() }).from(videoComments).where(eq(videoComments.videoId, id)),
  ])
  return Response.json({ comments: comments.map((comment) => ({ ...comment, author: comment.author || 'cursory.click member', adminReplyBy: comment.adminReplyBy || null, createdAt: comment.createdAt.toISOString(), adminReplyAt: comment.adminReplyAt?.toISOString() ?? null })), commentCount: totals[0]?.value ?? 0, authenticated: Boolean(user) }, { headers: { 'Cache-Control': 'private, no-store' } })
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await authorizeUserMutation(request)
  if (!user) return Response.json({ error: 'Sign in to comment.' }, { status: 401 })
  const { id } = await params
  let input: unknown
  try { input = await request.json() } catch { return Response.json({ error: 'Invalid request.' }, { status: 400 }) }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return Response.json({ error: 'Invalid request.' }, { status: 400 })
  const body = (input as Record<string, unknown>).body
  if (typeof body !== 'string' || !body.trim() || body.trim().length > 2000) return Response.json({ error: 'Comments must be between 1 and 2,000 characters.' }, { status: 400 })
  const [video] = await db.select({ id: videos.id, premiumOnly: videos.premiumOnly }).from(videos).where(and(eq(videos.id, id), eq(videos.published, true))).limit(1)
  if (!video) return Response.json({ error: 'Video not found.' }, { status: 404 })
  if (!(await canViewPremiumVideo(user.id, video.premiumOnly))) return Response.json({ error: 'Premium membership required.' }, { status: 403, headers: { 'Cache-Control': 'private, no-store' } })
  await db.insert(videoComments).values({ id: randomUUID(), videoId: id, userId: user.id, body: body.trim(), createdAt: new Date() })
  return Response.json({ success: true }, { status: 201 })
}
