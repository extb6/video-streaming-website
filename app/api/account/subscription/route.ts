import { randomUUID } from 'node:crypto'
import { and, desc, eq, sql } from 'drizzle-orm'
import { authorizeUserMutation, getActiveUser } from '@/lib/access'
import { db } from '@/lib/db'
import { videoPaymentRequests, videoSubscriptions, videoWallets, videoWalletTransactions } from '@/lib/admin-schema'
import { notifyUser } from '@/lib/notifications'
import { getPaymentSettings, getSubscriptionState } from '@/lib/monetization'
import { getPlanPriceCents } from '@/lib/premium-plans'

export async function GET(request: Request) {
  const user = await getActiveUser(request)
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const [settings, subscription, requests, wallets] = await Promise.all([
    getPaymentSettings(),
    getSubscriptionState(user.id),
    db.select({ id: videoPaymentRequests.id, amountCents: videoPaymentRequests.amountCents, currency: videoPaymentRequests.currency, planName: videoPaymentRequests.planName, billingInterval: videoPaymentRequests.billingInterval, paymentReference: videoPaymentRequests.paymentReference, status: videoPaymentRequests.status, reviewNote: videoPaymentRequests.reviewNote, createdAt: videoPaymentRequests.createdAt }).from(videoPaymentRequests)
      .where(eq(videoPaymentRequests.userId, user.id)).orderBy(desc(videoPaymentRequests.createdAt)).limit(20),
    db.select({ balanceCents: videoWallets.balanceCents }).from(videoWallets).where(eq(videoWallets.userId, user.id)).limit(1),
  ])
  return Response.json({
    settings: { planName: settings.planName, currency: settings.currency, plans: settings.plans, paymentInstructions: settings.paymentInstructions, paymentUrl: settings.paymentUrl, supportEmail: settings.supportEmail, bankDepositEnabled: settings.bankDepositEnabled, cryptoDepositEnabled: settings.cryptoDepositEnabled },
    subscription,
    balanceCents: wallets[0]?.balanceCents ?? 0,
    requests: requests.map((item) => ({ ...item, createdAt: item.createdAt.toISOString() })),
  }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(request: Request) {
  const user = await authorizeUserMutation(request)
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  let input: unknown
  try { input = await request.json() } catch { return Response.json({ error: 'Invalid request' }, { status: 400 }) }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return Response.json({ error: 'Invalid request' }, { status: 400 })
  const values = input as Record<string, unknown>
  const useWallet = values.useWallet === true
  const paymentReference = values.paymentReference
  const planId = values.planId
  const billingInterval = values.billingInterval
  if (typeof planId !== 'string' || (billingInterval !== 'monthly' && billingInterval !== 'yearly')) return Response.json({ error: 'Choose a valid Premium plan and billing period.' }, { status: 400 })
  if (!useWallet && (typeof paymentReference !== 'string' || !paymentReference.trim() || paymentReference.trim().length > 200)) return Response.json({ error: 'Enter a payment reference up to 200 characters.' }, { status: 400 })

  const settings = await getPaymentSettings()
  const plan = settings.plans.find((item) => item.id === planId)
  if (!plan) return Response.json({ error: 'That Premium plan is not available.' }, { status: 400 })
  const amountCents = getPlanPriceCents(plan, billingInterval)
  const periodMonths = billingInterval === 'yearly' ? 12 : 1
  if ((await getSubscriptionState(user.id)).status === 'active') return Response.json({ error: 'Your Premium subscription is already active.' }, { status: 409 })

  if (useWallet) {
    const now = new Date()
    const result = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${user.id}))`)
      const [subscription] = await tx.select({ status: videoSubscriptions.status, currentPeriodEnd: videoSubscriptions.currentPeriodEnd }).from(videoSubscriptions).where(eq(videoSubscriptions.userId, user.id)).for('update').limit(1)
      if (subscription?.status === 'active' && subscription.currentPeriodEnd && subscription.currentPeriodEnd.getTime() > now.getTime()) return { kind: 'active' as const }
      await tx.insert(videoWallets).values({ userId: user.id, balanceCents: 0, updatedAt: now }).onConflictDoNothing()
      const [wallet] = await tx.select({ balanceCents: videoWallets.balanceCents }).from(videoWallets).where(eq(videoWallets.userId, user.id)).for('update')
      if (wallet.balanceCents < amountCents) return { kind: 'insufficient' as const }
      const balanceAfterCents = wallet.balanceCents - amountCents
      const periodEnd = new Date(now)
      periodEnd.setUTCMonth(periodEnd.getUTCMonth() + periodMonths)
      await tx.update(videoWallets).set({ balanceCents: balanceAfterCents, updatedAt: now }).where(eq(videoWallets.userId, user.id))
      const [purchase] = await tx.insert(videoPaymentRequests).values({ id: randomUUID(), userId: user.id, amountCents, currency: settings.currency, planName: plan.name, billingInterval, paymentReference: 'wallet-balance', status: 'approved', verifiedBy: user.id, verifiedAt: now, reviewNote: 'Paid using wallet balance.', createdAt: now }).returning({ id: videoPaymentRequests.id })
      await tx.insert(videoWalletTransactions).values({ id: randomUUID(), userId: user.id, actorId: user.id, kind: 'premium_purchase', amountCents: -amountCents, balanceAfterCents, note: `${plan.name} (${billingInterval})`, createdAt: now })
      await tx.insert(videoSubscriptions).values({ userId: user.id, status: 'active', currentPeriodStart: now, currentPeriodEnd: periodEnd, currentPaymentRequestId: purchase.id, updatedAt: now }).onConflictDoUpdate({ target: videoSubscriptions.userId, set: { status: 'active', currentPeriodStart: now, currentPeriodEnd: periodEnd, currentPaymentRequestId: purchase.id, updatedAt: now } })
      return { kind: 'purchased' as const, balanceCents: balanceAfterCents }
    })
    if (result.kind === 'active') return Response.json({ error: 'Your Premium subscription is already active.' }, { status: 409 })
    if (result.kind === 'insufficient') return Response.json({ error: 'Your wallet balance is not enough to purchase this Premium plan.' }, { status: 409 })
    await notifyUser(user.id, 'payment_approved', { plan: plan.name, period: periodMonths === 12 ? 'one year' : 'one month', detail: '' }, '/account/subscription')
    return Response.json({ success: true, balanceCents: result.balanceCents }, { status: 201 })
  }

  if (!settings.bankDepositEnabled) return Response.json({ error: 'Manual bank payments are currently unavailable. Add wallet funds using an enabled deposit method instead.' }, { status: 409 })
  if (!settings.paymentInstructions.trim()) return Response.json({ error: 'Payment instructions are not configured yet.' }, { status: 503 })
  const result = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${user.id}))`)
    const [subscription] = await tx.select({ status: videoSubscriptions.status, currentPeriodEnd: videoSubscriptions.currentPeriodEnd }).from(videoSubscriptions).where(eq(videoSubscriptions.userId, user.id)).for('update').limit(1)
    if (subscription?.status === 'active' && subscription.currentPeriodEnd && subscription.currentPeriodEnd.getTime() > Date.now()) return { kind: 'active' as const }
    const [pending] = await tx.select({ id: videoPaymentRequests.id }).from(videoPaymentRequests).where(and(eq(videoPaymentRequests.userId, user.id), eq(videoPaymentRequests.status, 'pending'))).limit(1)
    if (pending) return { kind: 'pending' as const }
    const [created] = await tx.insert(videoPaymentRequests).values({ id: randomUUID(), userId: user.id, amountCents, currency: settings.currency, planName: plan.name, billingInterval, paymentReference: (paymentReference as string).trim(), status: 'pending' }).returning({ id: videoPaymentRequests.id })
    return { kind: 'created' as const, id: created.id }
  })
  if (result.kind === 'active') return Response.json({ error: 'Your Premium subscription is already active.' }, { status: 409 })
  if (result.kind === 'pending') return Response.json({ error: 'You already have a payment request waiting for review.' }, { status: 409 })
  return Response.json({ success: true, id: result.id }, { status: 201 })
}
