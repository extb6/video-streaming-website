import { eq } from 'drizzle-orm'
import { authorizeMutation } from '@/lib/access'
import { getAdminUser } from '@/lib/admin-auth'
import { db } from '@/lib/db'
import { videoNotificationTemplates } from '@/lib/admin-schema'
import { notificationEvents } from '@/lib/notifications'

export async function GET(request: Request) {
  if (!(await getAdminUser(request))) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const rows = await db.select().from(videoNotificationTemplates)
  const templates = notificationEvents.map((event) => rows.find((row) => row.eventKey === event.key) ?? {
    eventKey: event.key, label: event.label, inAppEnabled: true, emailEnabled: event.key !== 'account_created',
    titleTemplate: event.title, bodyTemplate: event.body, emailSubjectTemplate: event.subject,
    emailBodyTemplate: event.emailBody, updatedAt: null,
  })
  return Response.json({ templates }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function PUT(request: Request) {
  const actor = await authorizeMutation(request)
  if (!actor) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  let input: unknown
  try { input = await request.json() } catch { return Response.json({ error: 'Invalid request' }, { status: 400 }) }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return Response.json({ error: 'Invalid request' }, { status: 400 })
  const values = input as Record<string, unknown>
  const eventKey = typeof values.eventKey === 'string' ? values.eventKey : ''
  const base = notificationEvents.find((event) => event.key === eventKey)
  if (!base) return Response.json({ error: 'Choose a supported notification event.' }, { status: 400 })
  const titleTemplate = typeof values.titleTemplate === 'string' ? values.titleTemplate.trim() : ''
  const bodyTemplate = typeof values.bodyTemplate === 'string' ? values.bodyTemplate.trim() : ''
  const emailSubjectTemplate = typeof values.emailSubjectTemplate === 'string' ? values.emailSubjectTemplate.trim() : ''
  const emailBodyTemplate = typeof values.emailBodyTemplate === 'string' ? values.emailBodyTemplate.trim() : ''
  if (typeof values.inAppEnabled !== 'boolean' || typeof values.emailEnabled !== 'boolean' || !titleTemplate || titleTemplate.length > 120 || !bodyTemplate || bodyTemplate.length > 2000 || !emailSubjectTemplate || emailSubjectTemplate.length > 200 || !emailBodyTemplate || emailBodyTemplate.length > 12000) {
    return Response.json({ error: 'Check the template content and character limits.' }, { status: 400 })
  }
  const now = new Date()
  await db.insert(videoNotificationTemplates).values({ eventKey, label: base.label, inAppEnabled: values.inAppEnabled, emailEnabled: values.emailEnabled, titleTemplate, bodyTemplate, emailSubjectTemplate, emailBodyTemplate, updatedBy: actor.id, updatedAt: now }).onConflictDoUpdate({
    target: videoNotificationTemplates.eventKey,
    set: { inAppEnabled: values.inAppEnabled, emailEnabled: values.emailEnabled, titleTemplate, bodyTemplate, emailSubjectTemplate, emailBodyTemplate, updatedBy: actor.id, updatedAt: now },
  })
  return Response.json({ success: true })
}
