import { eq } from 'drizzle-orm'
import { authorizeMutation } from '@/lib/access'
import { getAdminUser } from '@/lib/admin-auth'
import { db } from '@/lib/db'
import { videoSmtpSettings } from '@/lib/admin-schema'
import { encryptSmtpPassword } from '@/lib/mailer'

function validEmail(value: string) { return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) }

export async function GET(request: Request) {
  if (!(await getAdminUser(request))) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const [settings] = await db.select({ host: videoSmtpSettings.host, port: videoSmtpSettings.port, secure: videoSmtpSettings.secure, username: videoSmtpSettings.username, fromName: videoSmtpSettings.fromName, fromEmail: videoSmtpSettings.fromEmail, passwordCiphertext: videoSmtpSettings.passwordCiphertext, updatedAt: videoSmtpSettings.updatedAt }).from(videoSmtpSettings).where(eq(videoSmtpSettings.id, 1)).limit(1)
  return Response.json({ settings: settings ? { host: settings.host, port: settings.port, secure: settings.secure, username: settings.username ?? '', fromName: settings.fromName, fromEmail: settings.fromEmail, passwordSet: Boolean(settings.passwordCiphertext), updatedAt: settings.updatedAt.toISOString() } : null }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function PUT(request: Request) {
  const actor = await authorizeMutation(request)
  if (!actor) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  let input: unknown
  try { input = await request.json() } catch { return Response.json({ error: 'Invalid request' }, { status: 400 }) }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return Response.json({ error: 'Invalid request' }, { status: 400 })
  const values = input as Record<string, unknown>
  const host = typeof values.host === 'string' ? values.host.trim() : ''
  const port = values.port
  const secure = values.secure
  const username = typeof values.username === 'string' ? values.username.trim() : ''
  const password = typeof values.password === 'string' ? values.password : ''
  const fromName = typeof values.fromName === 'string' ? values.fromName.trim() : ''
  const fromEmail = typeof values.fromEmail === 'string' ? values.fromEmail.trim().toLowerCase() : ''
  if (!host || host.length > 255 || /[\s/\\]/.test(host) || !Number.isInteger(port) || (port as number) < 1 || (port as number) > 65535 || typeof secure !== 'boolean' || username.length > 255 || password.length > 512 || !fromName || fromName.length > 120 || !validEmail(fromEmail)) return Response.json({ error: 'Check the mail server, port, sender name, and sender email.' }, { status: 400 })
  const [existing] = await db.select({ passwordCiphertext: videoSmtpSettings.passwordCiphertext, passwordIv: videoSmtpSettings.passwordIv, passwordAuthTag: videoSmtpSettings.passwordAuthTag }).from(videoSmtpSettings).where(eq(videoSmtpSettings.id, 1)).limit(1)
  const encrypted = password ? encryptSmtpPassword(password) : existing?.passwordCiphertext && existing.passwordIv && existing.passwordAuthTag ? { passwordCiphertext: existing.passwordCiphertext, passwordIv: existing.passwordIv, passwordAuthTag: existing.passwordAuthTag } : null
  if (username && !encrypted) return Response.json({ error: 'Enter the SMTP password before saving authenticated SMTP settings.' }, { status: 400 })
  const now = new Date()
  await db.insert(videoSmtpSettings).values({ id: 1, host, port: port as number, secure, username: username || null, passwordCiphertext: encrypted?.passwordCiphertext ?? null, passwordIv: encrypted?.passwordIv ?? null, passwordAuthTag: encrypted?.passwordAuthTag ?? null, fromName, fromEmail, updatedBy: actor.id, updatedAt: now }).onConflictDoUpdate({ target: videoSmtpSettings.id, set: { host, port: port as number, secure, username: username || null, passwordCiphertext: encrypted?.passwordCiphertext ?? null, passwordIv: encrypted?.passwordIv ?? null, passwordAuthTag: encrypted?.passwordAuthTag ?? null, fromName, fromEmail, updatedBy: actor.id, updatedAt: now } })
  return Response.json({ success: true })
}
