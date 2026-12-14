import { randomUUID } from 'node:crypto'
import { and, desc, eq, sql } from 'drizzle-orm'
import { authorizeUserMutation } from '@/lib/access'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { videoPaymentRequests } from '@/lib/admin-schema'
import { getPaymentSettings, getSubscriptionState } from '@/lib/monetization'

export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const [settings, subscription, requests] = await Promise.all([
    getPaymentSettings(),
    getSubscriptionState(session.user.id),
    db.select({ id: videoPaymentRequests.id, amountCents: videoPaymentRequests.amountCents, currency: videoPaymentRequests.currency, paymentReference: videoPaymentRequests.paymentReference, status: videoPaymentRequests.status, reviewNote: videoPaymentRequests.reviewNote, createdAt: videoPaymentRequests.createdAt }).from(videoPaymentRequests)
      .where(eq(videoPaymentRequests.userId, session.user.id)).orderBy(desc(videoPaymentRequests.createdAt)).limit(20),
  ])
  return Response.json({
    settings: settings && { planName: settings.planName, currency: settings.currency, priceCents: settings.priceCents, paymentInstructions: settings.paymentInstructions, paymentUrl: settings.paymentUrl, supportEmail: settings.supportEmail },
    subscription,
    requests: requests.map((item) => ({ ...item, createdAt: item.createdAt.toISOString() })),
  }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(request: Request) {
  const user = await authorizeUserMutation(request)
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  let input: unknown
  try { input = await request.json() } catch { return Response.json({ error: 'Invalid request' }, { status: 400 }) }
  const paymentReference = input && typeof input === 'object' && !Array.isArray(input) ? (input as Record<string, unknown>).paymentReference : null
  if (typeof paymentReference !== 'string' || !paymentReference.trim() || paymentReference.trim().length > 200) return Response.json({ error: 'Enter a payment reference up to 200 characters.' }, { status: 400 })

  const settings = await getPaymentSettings()
  if (!settings?.paymentInstructions.trim()) return Response.json({ error: 'Payment instructions are not configured yet.' }, { status: 503 })
  if ((await getSubscriptionState(user.id)).status === 'active') return Response.json({ error: 'Your Premium subscription is already active.' }, { status: 409 })

  const result = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${user.id}))`)
    const [pending] = await tx.select({ id: videoPaymentRequests.id }).from(videoPaymentRequests).where(and(eq(videoPaymentRequests.userId, user.id), eq(videoPaymentRequests.status, 'pending'))).limit(1)
    if (pending) return null
    const [created] = await tx.insert(videoPaymentRequests).values({ id: randomUUID(), userId: user.id, amountCents: settings.priceCents, currency: settings.currency, paymentReference: paymentReference.trim(), status: 'pending' }).returning({ id: videoPaymentRequests.id })
    return created
  })
  if (!result) return Response.json({ error: 'You already have a payment request waiting for review.' }, { status: 409 })
  return Response.json({ success: true, id: result.id }, { status: 201 })
}
