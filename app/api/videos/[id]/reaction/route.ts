import { and, count, eq } from 'drizzle-orm'
import { authorizeUserMutation, getActiveUser, isVideoAdmin } from '@/lib/access'
import { db } from '@/lib/db'
import { videoReactions } from '@/lib/admin-schema'
import { getSubscriptionState } from '@/lib/monetization'
import { videos } from '@/lib/videos'

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const [video] = await db.select({ id: videos.id, premiumOnly: videos.premiumOnly }).from(videos).where(and(eq(videos.id, id), eq(videos.published, true))).limit(1)
  if (!video) return Response.json({ error: 'Video not found.' }, { status: 404 })
  const user = await getActiveUser(request)
  if (video.premiumOnly) {
    if (!user) return Response.json({ error: 'Premium membership required.' }, { status: 403, headers: { 'Cache-Control': 'private, no-store' } })
    const [admin, subscription] = await Promise.all([isVideoAdmin(user.id), getSubscriptionState(user.id)])
    if (!admin && subscription.status !== 'active') return Response.json({ error: 'Premium membership required.' }, { status: 403, headers: { 'Cache-Control': 'private, no-store' } })
  }
  const [likes, dislikes, own] = await Promise.all([
    db.select({ value: count() }).from(videoReactions).where(and(eq(videoReactions.videoId, id), eq(videoReactions.reaction, 'like'))),
    db.select({ value: count() }).from(videoReactions).where(and(eq(videoReactions.videoId, id), eq(videoReactions.reaction, 'dislike'))),
    user ? db.select({ reaction: videoReactions.reaction }).from(videoReactions).where(and(eq(videoReactions.videoId, id), eq(videoReactions.userId, user.id))).limit(1) : Promise.resolve([]),
  ])
  return Response.json({ likes: likes[0]?.value ?? 0, dislikes: dislikes[0]?.value ?? 0, reaction: own[0]?.reaction ?? null, authenticated: Boolean(user) }, { headers: { 'Cache-Control': 'private, no-store' } })
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await authorizeUserMutation(request)
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  let input: unknown
  try { input = await request.json() } catch { return Response.json({ error: 'Invalid request' }, { status: 400 }) }
  const reaction = input && typeof input === 'object' && !Array.isArray(input) ? (input as Record<string, unknown>).reaction : null
  if (reaction !== 'like' && reaction !== 'dislike' && reaction !== null) return Response.json({ error: 'Choose a like or dislike.' }, { status: 400 })
  const [video] = await db.select({ id: videos.id, premiumOnly: videos.premiumOnly }).from(videos).where(and(eq(videos.id, id), eq(videos.published, true))).limit(1)
  if (!video) return Response.json({ error: 'Video not found.' }, { status: 404 })
  if (video.premiumOnly) {
    const [admin, subscription] = await Promise.all([isVideoAdmin(user.id), getSubscriptionState(user.id)])
    if (!admin && subscription.status !== 'active') return Response.json({ error: 'Premium membership required.' }, { status: 403 })
  }
  if (reaction === null) await db.delete(videoReactions).where(and(eq(videoReactions.userId, user.id), eq(videoReactions.videoId, id)))
  else await db.insert(videoReactions).values({ userId: user.id, videoId: id, reaction, createdAt: new Date() }).onConflictDoUpdate({ target: [videoReactions.userId, videoReactions.videoId], set: { reaction, createdAt: new Date() } })
  return Response.json({ success: true })
}
