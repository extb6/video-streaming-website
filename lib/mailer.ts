import 'server-only'
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import nodemailer from 'nodemailer'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { videoSmtpSettings } from '@/lib/admin-schema'

function encryptionKey() {
  const secret = process.env.SMTP_SETTINGS_ENCRYPTION_KEY
  if (!secret) throw new Error('SMTP settings encryption is not configured.')
  return createHash('sha256').update(secret).digest()
}

export function encryptSmtpPassword(password: string) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv)
  const ciphertext = Buffer.concat([cipher.update(password, 'utf8'), cipher.final()])
  return { passwordCiphertext: ciphertext.toString('base64'), passwordIv: iv.toString('base64'), passwordAuthTag: cipher.getAuthTag().toString('base64') }
}

function decryptSmtpPassword(settings: typeof videoSmtpSettings.$inferSelect) {
  if (!settings.passwordCiphertext || !settings.passwordIv || !settings.passwordAuthTag) return null
  const decipher = createDecipheriv('aes-256-gcm', encryptionKey(), Buffer.from(settings.passwordIv, 'base64'))
  decipher.setAuthTag(Buffer.from(settings.passwordAuthTag, 'base64'))
  return Buffer.concat([decipher.update(Buffer.from(settings.passwordCiphertext, 'base64')), decipher.final()]).toString('utf8')
}

export async function getSmtpSettings() {
  const [settings] = await db.select({ host: videoSmtpSettings.host, port: videoSmtpSettings.port, secure: videoSmtpSettings.secure, username: videoSmtpSettings.username, passwordCiphertext: videoSmtpSettings.passwordCiphertext, fromName: videoSmtpSettings.fromName, fromEmail: videoSmtpSettings.fromEmail, updatedAt: videoSmtpSettings.updatedAt }).from(videoSmtpSettings).where(eq(videoSmtpSettings.id, 1)).limit(1)
  return settings ?? null
}

export async function sendProjectEmail(to: string, subject: string, text: string) {
  const [settings] = await db.select().from(videoSmtpSettings).where(eq(videoSmtpSettings.id, 1)).limit(1)
  if (!settings) throw new Error('SMTP is not configured.')
  const password = decryptSmtpPassword(settings)
  const transporter = nodemailer.createTransport({ host: settings.host, port: settings.port, secure: settings.secure, auth: settings.username ? { user: settings.username, pass: password ?? '' } : undefined, connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000 })
  await transporter.sendMail({ from: { name: settings.fromName, address: settings.fromEmail }, to, subject, text })
}
