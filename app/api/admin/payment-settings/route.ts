import { authorizeMutation } from '@/lib/access'
import { getAdminUser } from '@/lib/admin-auth'
import { db } from '@/lib/db'
import { videoPaymentSettings } from '@/lib/admin-schema'
import { getPaymentSettings } from '@/lib/monetization'

function validHttpsUrl(value: string) {
  try { const url = new URL(value); return url.protocol === 'https:' } catch { return false }
}

export async function GET(request: Request) {
  if (!(await getAdminUser(request))) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const settings = await getPaymentSettings()
  return Response.json({ settings }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function PUT(request: Request) {
  const user = await authorizeMutation(request)
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  let input: unknown
  try { input = await request.json() } catch { return Response.json({ error: 'Invalid request' }, { status: 400 }) }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return Response.json({ error: 'Invalid request' }, { status: 400 })
  const values = input as Record<string, unknown>
  const planName = typeof values.planName === 'string' ? values.planName.trim() : ''
  const currency = typeof values.currency === 'string' ? values.currency.trim().toUpperCase() : ''
  const priceCents = values.priceCents
  const paymentInstructions = typeof values.paymentInstructions === 'string' ? values.paymentInstructions.trim() : ''
  const paymentUrl = typeof values.paymentUrl === 'string' && values.paymentUrl.trim() ? values.paymentUrl.trim() : null
  const supportEmail = typeof values.supportEmail === 'string' && values.supportEmail.trim() ? values.supportEmail.trim() : null
  if (!planName || planName.length > 80 || !/^[A-Z]{3}$/.test(currency) || !Number.isInteger(priceCents) || (priceCents as number) < 1 || (priceCents as number) > 10000000 || paymentInstructions.length > 5000 || (paymentUrl && (paymentUrl.length > 2048 || !validHttpsUrl(paymentUrl))) || (supportEmail && (supportEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supportEmail)))) {
    return Response.json({ error: 'Check the plan name, currency, price, payment instructions, and contact details.' }, { status: 400 })
  }
  await db.insert(videoPaymentSettings).values({ id: 1, planName, currency, priceCents: priceCents as number, paymentInstructions, paymentUrl, supportEmail, updatedBy: user.id, updatedAt: new Date() })
    .onConflictDoUpdate({ target: videoPaymentSettings.id, set: { planName, currency, priceCents: priceCents as number, paymentInstructions, paymentUrl, supportEmail, updatedBy: user.id, updatedAt: new Date() } })
  return Response.json({ success: true })
}
