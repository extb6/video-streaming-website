import 'server-only'
import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { authUsers, videoNotificationTemplates, videoNotifications } from '@/lib/admin-schema'
import { sendProjectEmail } from '@/lib/mailer'

export const notificationEvents = [
  { key: 'account_created', label: 'Welcome / account created', title: 'Welcome to cursory.click', body: 'Your account is ready. Start exploring stories and creators.', subject: 'Welcome to cursory.click', emailBody: 'Hi {{name}},\n\nYour cursory.click account is ready. Start exploring stories and creators.' },
  { key: 'kyc_approved', label: 'Identity verification approved', title: 'Identity verification approved', body: 'Your identity verification is complete. You can continue setting up your publisher profile.', subject: 'Your identity verification was approved', emailBody: 'Hi {{name}},\n\nYour identity verification is complete. You can continue setting up your publisher profile.' },
  { key: 'kyc_rejected', label: 'Identity verification declined', title: 'Identity verification update', body: 'Your identity verification was not approved. {{detail}}', subject: 'An update on your identity verification', emailBody: 'Hi {{name}},\n\nYour identity verification was not approved. {{detail}}' },
  { key: 'publisher_request_received', label: 'Publisher request received', title: 'Publisher request received', body: 'We received your request to publish on cursory.click.', subject: 'We received your publisher request', emailBody: 'Hi {{name}},\n\nWe received your publisher request and will let you know when it has been reviewed.' },
  { key: 'publisher_approved', label: 'Publisher application approved', title: 'You can now publish stories', body: 'Your publisher application was approved. You can now share your videos on cursory.click.', subject: 'Your publisher application was approved', emailBody: 'Hi {{name}},\n\nYour publisher application was approved. You can now share videos on cursory.click.' },
  { key: 'publisher_rejected', label: 'Publisher application declined', title: 'Publisher application update', body: 'Your publisher application was not approved. {{detail}}', subject: 'An update on your publisher application', emailBody: 'Hi {{name}},\n\nYour publisher application was not approved. {{detail}}' },
  { key: 'payment_approved', label: 'Premium payment approved', title: 'Premium is active', body: 'Your {{plan}} plan is active for {{period}}.', subject: 'Your Premium payment was verified', emailBody: 'Hi {{name}},\n\nYour {{plan}} plan is active for {{period}}.' },
  { key: 'payment_rejected', label: 'Premium payment declined', title: 'Premium payment update', body: 'Your payment request was declined. {{detail}}', subject: 'An update on your Premium payment', emailBody: 'Hi {{name}},\n\nYour payment request was declined. {{detail}}' },
  { key: 'wallet_adjusted', label: 'Wallet balance adjusted', title: 'Wallet balance updated', body: '{{amount}} was {{direction}} your account balance. {{detail}}', subject: 'Your wallet balance was updated', emailBody: 'Hi {{name}},\n\n{{amount}} was {{direction}} your account balance. {{detail}}' },
  { key: 'premium_access_changed', label: 'Premium access changed', title: 'Premium access updated', body: '{{detail}}', subject: 'Your Premium access was updated', emailBody: 'Hi {{name}},\n\n{{detail}}' },
  { key: 'video_published', label: 'Video published', title: 'Your story is live', body: '{{title}} is now published on cursory.click.', subject: 'Your story is live on cursory.click', emailBody: 'Hi {{name}},\n\n{{title}} is now published on cursory.click.' },
] as const

export type NotificationEventKey = (typeof notificationEvents)[number]['key']

function renderTemplate(template: string, values: Record<string, string>) {
  return template.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (_, key: string) => values[key] ?? '')
}

export async function notifyUser(userId: string, eventKey: NotificationEventKey, values: Record<string, string>, actionUrl: string | null = null) {
  const [user, config] = await Promise.all([
    db.select({ id: authUsers.id, name: authUsers.name, email: authUsers.email }).from(authUsers).where(eq(authUsers.id, userId)).limit(1).then((rows) => rows[0]),
    db.select().from(videoNotificationTemplates).where(eq(videoNotificationTemplates.eventKey, eventKey)).limit(1).then((rows) => rows[0]),
  ])
  if (!user || !config) return { inAppSent: false, emailSent: false }
  const variables = { name: user.name, ...values }
  if (config.inAppEnabled) {
    await db.insert(videoNotifications).values({ id: randomUUID(), userId, title: renderTemplate(config.titleTemplate, variables).slice(0, 120), body: renderTemplate(config.bodyTemplate, variables).slice(0, 2000), actionUrl, createdAt: new Date() })
  }
  let emailSent = false
  if (config.emailEnabled) {
    try {
      await sendProjectEmail(user.email, renderTemplate(config.emailSubjectTemplate, variables).slice(0, 200), renderTemplate(config.emailBodyTemplate, variables).slice(0, 12000))
      emailSent = true
    } catch (error) {
      console.error('Notification email delivery failed', { eventKey, userId, error })
    }
  }
  return { inAppSent: config.inAppEnabled, emailSent }
}
