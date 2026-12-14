import { and, desc, eq, isNull } from 'drizzle-orm'
import { authorizeUserMutation, getActiveUser } from '@/lib/access'
import { db } from '@/lib/db'
import { videoNotifications } from '@/lib/admin-schema'

export async function GET(request: Request) {
  const user = await getActiveUser(request)
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const notifications = await db.select({ id: videoNotifications.id, title: videoNotifications.title, body: videoNotifications.body, actionUrl: videoNotifications.actionUrl, readAt: videoNotifications.readAt, createdAt: videoNotifications.createdAt }).from(videoNotifications).where(eq(videoNotifications.userId, user.id)).orderBy(desc(videoNotifications.createdAt)).limit(50)
  return Response.json({ notifications: notifications.map((item) => ({ ...item, readAt: item.readAt?.toISOString() ?? null, createdAt: item.createdAt.toISOString() })), unreadCount: notifications.filter((item) => !item.readAt).length }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function PATCH(request: Request) {
  const user = await authorizeUserMutation(request)
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  let input: unknown
  try { input = await request.json() } catch { return Response.json({ error: 'Invalid request' }, { status: 400 }) }
  const id = input && typeof input === 'object' && !Array.isArray(input) ? (input as Record<string, unknown>).id : null
  const now = new Date()
  if (id === 'all') {
    await db.update(videoNotifications).set({ readAt: now }).where(and(eq(videoNotifications.userId, user.id), isNull(videoNotifications.readAt)))
    return Response.json({ success: true })
  }
  if (typeof id !== 'string' || id.length > 100) return Response.json({ error: 'Choose a notification to mark as read.' }, { status: 400 })
  await db.update(videoNotifications).set({ readAt: now }).where(and(eq(videoNotifications.id, id), eq(videoNotifications.userId, user.id), isNull(videoNotifications.readAt)))
  return Response.json({ success: true })
}
