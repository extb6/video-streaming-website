import { randomUUID } from 'node:crypto'
import { desc, eq } from 'drizzle-orm'
import { authorizeMutation } from '@/lib/access'
import { getAdminUser } from '@/lib/admin-auth'
import { db } from '@/lib/db'
import { videoAnnouncements } from '@/lib/admin-schema'

export async function GET(request: Request) {
  const admin = await getAdminUser(request)
  if (!admin) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const announcements = await db.select().from(videoAnnouncements)
    .orderBy(desc(videoAnnouncements.isPinned), desc(videoAnnouncements.createdAt))
    .limit(200)
  return Response.json({ announcements: announcements.map((announcement) => ({
    ...announcement,
    createdAt: announcement.createdAt.toISOString(),
    updatedAt: announcement.updatedAt.toISOString(),
  })) }, { headers: { 'Cache-Control': 'private, no-store' } })
}

export async function POST(request: Request) {
  const admin = await authorizeMutation(request)
  if (!admin) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  let input: unknown
  try { input = await request.json() } catch { return Response.json({ error: 'Invalid request.' }, { status: 400 }) }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return Response.json({ error: 'Invalid request.' }, { status: 400 })

  const values = input as Record<string, unknown>
  if (Object.keys(values).some((key) => !['title', 'body', 'isPinned', 'isPublished'].includes(key))) return Response.json({ error: 'Unsupported announcement fields.' }, { status: 400 })
  const title = typeof values.title === 'string' ? values.title.trim() : ''
  const body = typeof values.body === 'string' ? values.body.trim() : ''
  if (!title || title.length > 120 || !body || body.length > 2000) return Response.json({ error: 'Enter a title up to 120 characters and a message up to 2,000 characters.' }, { status: 400 })
  if (values.isPinned !== undefined && typeof values.isPinned !== 'boolean') return Response.json({ error: 'Pin status must be true or false.' }, { status: 400 })
  if (values.isPublished !== undefined && typeof values.isPublished !== 'boolean') return Response.json({ error: 'Publish status must be true or false.' }, { status: 400 })

  const now = new Date()
  const [announcement] = await db.insert(videoAnnouncements).values({
    id: randomUUID(),
    title,
    body,
    isPinned: values.isPinned === true,
    isPublished: values.isPublished !== false,
    createdBy: admin.id,
    createdAt: now,
    updatedAt: now,
  }).returning({ id: videoAnnouncements.id })
  return Response.json({ success: true, id: announcement.id }, { status: 201 })
}

export async function PATCH(request: Request) {
  const admin = await authorizeMutation(request)
  if (!admin) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  let input: unknown
  try { input = await request.json() } catch { return Response.json({ error: 'Invalid request.' }, { status: 400 }) }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return Response.json({ error: 'Invalid request.' }, { status: 400 })

  const values = input as Record<string, unknown>
  if (Object.keys(values).some((key) => !['id', 'title', 'body', 'isPinned', 'isPublished'].includes(key))) return Response.json({ error: 'Unsupported announcement fields.' }, { status: 400 })
  const id = typeof values.id === 'string' ? values.id.trim() : ''
  if (!id) return Response.json({ error: 'Announcement ID is required.' }, { status: 400 })

  const update: Partial<typeof videoAnnouncements.$inferInsert> = { updatedAt: new Date() }
  if ('title' in values) {
    if (typeof values.title !== 'string' || !values.title.trim() || values.title.trim().length > 120) return Response.json({ error: 'Title must be between 1 and 120 characters.' }, { status: 400 })
    update.title = values.title.trim()
  }
  if ('body' in values) {
    if (typeof values.body !== 'string' || !values.body.trim() || values.body.trim().length > 2000) return Response.json({ error: 'Message must be between 1 and 2,000 characters.' }, { status: 400 })
    update.body = values.body.trim()
  }
  if ('isPinned' in values) {
    if (typeof values.isPinned !== 'boolean') return Response.json({ error: 'Pin status must be true or false.' }, { status: 400 })
    update.isPinned = values.isPinned
  }
  if ('isPublished' in values) {
    if (typeof values.isPublished !== 'boolean') return Response.json({ error: 'Publish status must be true or false.' }, { status: 400 })
    update.isPublished = values.isPublished
  }
  if (Object.keys(update).length === 1) return Response.json({ error: 'Choose at least one field to update.' }, { status: 400 })

  const [announcement] = await db.update(videoAnnouncements).set(update).where(eq(videoAnnouncements.id, id)).returning({ id: videoAnnouncements.id })
  if (!announcement) return Response.json({ error: 'Announcement not found.' }, { status: 404 })
  return Response.json({ success: true })
}
