import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { authorizeMutation } from '@/lib/access'
import { db } from '@/lib/db'
import { authUsers, videoNotifications } from '@/lib/admin-schema'
import { sendProjectEmail } from '@/lib/mailer'

export async function POST(request: Request) {
  const actor = await authorizeMutation(request)
  if (!actor) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  let input: unknown
  try { input = await request.json() } catch { return Response.json({ error: 'Invalid request' }, { status: 400 }) }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return Response.json({ error: 'Invalid request' }, { status: 400 })
  const values = input as Record<string, unknown>
  const userId = typeof values.userId === 'string' ? values.userId : ''
  const title = typeof values.title === 'string' ? values.title.trim() : ''
  const body = typeof values.body === 'string' ? values.body.trim() : ''
  const email = values.email === true
  if (!userId || !title || title.length > 120 || !body || body.length > 4000) return Response.json({ error: 'Enter a title and message within the character limits.' }, { status: 400 })
  const [user] = await db.select({ id: authUsers.id, email: authUsers.email }).from(authUsers).where(eq(authUsers.id, userId)).limit(1)
  if (!user) return Response.json({ error: 'Member not found.' }, { status: 404 })
  await db.insert(videoNotifications).values({ id: randomUUID(), userId, title, body, actionUrl: null, createdAt: new Date() })
  if (!email) return Response.json({ success: true, emailSent: false }, { status: 201 })
  try {
    await sendProjectEmail(user.email, title, body)
    return Response.json({ success: true, emailSent: true }, { status: 201 })
  } catch (error) {
    console.error('Member notification email failed', error)
    return Response.json({ success: true, emailSent: false, warning: 'The in-app notification was saved, but the email could not be sent.' }, { status: 201 })
  }
}
