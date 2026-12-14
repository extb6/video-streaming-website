import { randomUUID } from 'node:crypto'
import { and, desc, eq, sql } from 'drizzle-orm'
import { authorizeUserMutation, getActiveUser } from '@/lib/access'
import { db } from '@/lib/db'
import { videoNotifications, videoPaymentRequests, videoSubscriptions, videoWallets, videoWalletTransactions } from '@/lib/admin-schema'
import { getPaymentSettings, getSubscriptionState } from '@/lib/monetization'

export async function GET(request: Request) {
  const user = await getActiveUser(request)
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const [settings, subscription, requests, wallets] = await Promise.all([
    getPaymentSettings(),
    getSubscriptionState(user.id),
    db.select({ id: videoPaymentRequests.id, amountCents: videoPaymentRequests.amountCents, currency: videoPaymentRequests.currency, paymentReference: videoPaymentRequests.paymentReference, status: videoPaymentRequests.status, reviewNote: videoPaymentRequests.reviewNote, createdAt: videoPaymentRequests.createdAt }).from(videoPaymentRequests)
      .where(eq(videoPaymentRequests.userId, user.id)).orderBy(desc(videoPaymentRequests.createdAt)).limit(20),
    db.select({ balanceCents: videoWallets.balanceCents }).from(videoWallets).where(eq(videoWallets.userId, user.id)).limit(1),
  ])
  return Response.json({
    settings: settings && { planName: settings.planName, currency: settings.currency, priceCents: settings.priceCents, paymentInstructions: settings.paymentInstructions, paymentUrl: settings.paymentUrl, supportEmail: settings.supportEmail },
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
  if (!useWallet && (typeof paymentReference !== 'string' || !paymentReference.trim() || paymentReference.trim().length > 200)) return Response.json({ error: 'Enter a payment reference up to 200 characters.' }, { status: 400 })

  const settings = await getPaymentSettings()
  if ((await getSubscriptionState(user.id)).status === 'active') return Response.json({ error: 'Your Premium subscription is already active.' }, { status: 409 })

  if (useWallet) {
    const now = new Date()
    const result = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${user.id}))`)
      await tx.insert(videoWallets).values({ userId: user.id, balanceCents: 0, updatedAt: now }).onConflictDoNothing()
      const [wallet] = await tx.select({ balanceCents: videoWallets.balanceCents }).from(videoWallets).where(eq(videoWallets.userId, user.id)).for('update')
      if (wallet.balanceCents < settings.priceCents) return null
      const balanceAfterCents = wallet.balanceCents - settings.priceCents
      const periodEnd = new Date(now)
      periodEnd.setUTCMonth(periodEnd.getUTCMonth() + 1)
      await tx.update(videoWallets).set({ balanceCents: balanceAfterCents, updatedAt: now }).where(eq(videoWallets.userId, user.id))
      const [purchase] = await tx.insert(videoPaymentRequests).values({ id: randomUUID(), userId: user.id, amountCents: settings.priceCents, currency: settings.currency, paymentReference: 'wallet-balance', status: 'approved', verifiedBy: user.id, verifiedAt: now, reviewNote: 'Paid using wallet balance.', createdAt: now }).returning({ id: videoPaymentRequests.id })
      await tx.insert(videoWalletTransactions).values({ id: randomUUID(), userId: user.id, actorId: user.id, kind: 'premium_purchase', amountCents: -settings.priceCents, balanceAfterCents, note: settings.planName, createdAt: now })
      await tx.insert(videoSubscriptions).values({ userId: user.id, status: 'active', currentPeriodStart: now, currentPeriodEnd: periodEnd, currentPaymentRequestId: purchase.id, updatedAt: now }).onConflictDoUpdate({ target: videoSubscriptions.userId, set: { status: 'active', currentPeriodStart: now, currentPeriodEnd: periodEnd, currentPaymentRequestId: purchase.id, updatedAt: now } })
      await tx.insert(videoNotifications).values({ id: randomUUID(), userId: user.id, title: 'Premium is active', body: `${settings.planName} is active for one month.`, actionUrl: '/account/subscription', createdAt: now })
      return { balanceCents: balanceAfterCents }
    })
    if (!result) return Response.json({ error: 'Your wallet balance is not enough to purchase Premium.' }, { status: 409 })
    return Response.json({ success: true, balanceCents: result.balanceCents }, { status: 201 })
  }

  if (!settings.paymentInstructions.trim()) return Response.json({ error: 'Payment instructions are not configured yet.' }, { status: 503 })
  const result = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${user.id}))`)
    const [pending] = await tx.select({ id: videoPaymentRequests.id }).from(videoPaymentRequests).where(and(eq(videoPaymentRequests.userId, user.id), eq(videoPaymentRequests.status, 'pending'))).limit(1)
    if (pending) return null
    const [created] = await tx.insert(videoPaymentRequests).values({ id: randomUUID(), userId: user.id, amountCents: settings.priceCents, currency: settings.currency, paymentReference: (paymentReference as string).trim(), status: 'pending' }).returning({ id: videoPaymentRequests.id })
    return created
  })
  if (!result) return Response.json({ error: 'You already have a payment request waiting for review.' }, { status: 409 })
  return Response.json({ success: true, id: result.id }, { status: 201 })
}
