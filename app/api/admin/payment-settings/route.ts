import { authorizeMutation } from '@/lib/access'
import { getAdminUser } from '@/lib/admin-auth'
import { db } from '@/lib/db'
import { videoPaymentSettings, type PremiumPlan } from '@/lib/admin-schema'
import { getPaymentSettings } from '@/lib/monetization'
import { DEFAULT_PREMIUM_PLANS } from '@/lib/premium-plans'

function validHttpsUrl(value: string) {
  try { const url = new URL(value); return url.protocol === 'https:' } catch { return false }
}

function parsePlans(value: unknown): PremiumPlan[] | null {
  if (!Array.isArray(value) || value.length !== DEFAULT_PREMIUM_PLANS.length) return null
  const allowedIds = new Set(DEFAULT_PREMIUM_PLANS.map((plan) => plan.id))
  const ids = new Set<string>()
  const plans: PremiumPlan[] = []
  for (const item of value) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null
    const plan = item as Record<string, unknown>
    if (typeof plan.id !== 'string' || !allowedIds.has(plan.id) || ids.has(plan.id) || typeof plan.name !== 'string' || !plan.name.trim() || plan.name.trim().length > 80 || !Number.isInteger(plan.monthlyPriceCents) || (plan.monthlyPriceCents as number) < 1 || (plan.monthlyPriceCents as number) > 10000000 || !Number.isInteger(plan.yearlyDiscountCents) || (plan.yearlyDiscountCents as number) < 0 || (plan.yearlyDiscountCents as number) >= (plan.monthlyPriceCents as number) * 12) return null
    ids.add(plan.id)
    plans.push({ id: plan.id, name: plan.name.trim(), monthlyPriceCents: plan.monthlyPriceCents as number, yearlyDiscountCents: plan.yearlyDiscountCents as number })
  }
  return DEFAULT_PREMIUM_PLANS.map((defaultPlan) => plans.find((plan) => plan.id === defaultPlan.id)!)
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
  const plans = parsePlans(values.plans)
  const currency = typeof values.currency === 'string' ? values.currency.trim().toUpperCase() : ''
  const paymentInstructions = typeof values.paymentInstructions === 'string' ? values.paymentInstructions.trim() : ''
  const paymentUrl = typeof values.paymentUrl === 'string' && values.paymentUrl.trim() ? values.paymentUrl.trim() : null
  const supportEmail = typeof values.supportEmail === 'string' && values.supportEmail.trim() ? values.supportEmail.trim() : null
  const bankDepositEnabled = values.bankDepositEnabled
  const cryptoDepositEnabled = values.cryptoDepositEnabled
  const cryptoPayCurrency = typeof values.cryptoPayCurrency === 'string' ? values.cryptoPayCurrency.trim().toLowerCase() : ''
  if (!plans || !/^[A-Z]{3}$/.test(currency) || paymentInstructions.length > 5000 || (paymentUrl && (paymentUrl.length > 2048 || !validHttpsUrl(paymentUrl))) || (supportEmail && (supportEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supportEmail))) || typeof bankDepositEnabled !== 'boolean' || typeof cryptoDepositEnabled !== 'boolean' || !/^[a-z0-9]{2,32}$/.test(cryptoPayCurrency) || (!bankDepositEnabled && !cryptoDepositEnabled)) {
    return Response.json({ error: 'Check the plan details, currency, payment methods, instructions, and contact details. Enable at least one deposit method.' }, { status: 400 })
  }
  const firstPlan = plans[0]
  const now = new Date()
  await db.insert(videoPaymentSettings).values({ id: 1, planName: firstPlan.name, currency, priceCents: firstPlan.monthlyPriceCents, plans, paymentInstructions, paymentUrl, supportEmail, bankDepositEnabled, cryptoDepositEnabled, cryptoPayCurrency, updatedBy: user.id, updatedAt: now })
    .onConflictDoUpdate({ target: videoPaymentSettings.id, set: { planName: firstPlan.name, currency, priceCents: firstPlan.monthlyPriceCents, plans, paymentInstructions, paymentUrl, supportEmail, bankDepositEnabled, cryptoDepositEnabled, cryptoPayCurrency, updatedBy: user.id, updatedAt: now } })
  return Response.json({ success: true })
}
