import { randomUUID } from 'node:crypto'
import { and, desc, eq } from 'drizzle-orm'
import { authorizeMutation } from '@/lib/access'
import { getAdminUser } from '@/lib/admin-auth'
import { db } from '@/lib/db'
import { authUsers, videoPaymentRequests, videoSubscriptions } from '@/lib/admin-schema'
import { notifyUser } from '@/lib/notifications'

export async function GET(request: Request) {
  if (!(await getAdminUser(request))) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const requests = await db.select({
    id: videoPaymentRequests.id,
    userId: videoPaymentRequests.userId,
    name: authUsers.name,
    email: authUsers.email,
    amountCents: videoPaymentRequests.amountCents,
    currency: videoPaymentRequests.currency,
    planName: videoPaymentRequests.planName,
    billingInterval: videoPaymentRequests.billingInterval,
    paymentReference: videoPaymentRequests.paymentReference,
    status: videoPaymentRequests.status,
    reviewNote: videoPaymentRequests.reviewNote,
    createdAt: videoPaymentRequests.createdAt,
  }).from(videoPaymentRequests).leftJoin(authUsers, eq(videoPaymentRequests.userId, authUsers.id))
    .orderBy(desc(videoPaymentRequests.createdAt)).limit(250)
  return Response.json({ requests: requests.map((item) => ({ ...item, createdAt: item.createdAt.toISOString() })) }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function PATCH(request: Request) {
  const reviewer = await authorizeMutation(request)
  if (!reviewer) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  let input: unknown
  try { input = await request.json() } catch { return Response.json({ error: 'Invalid request' }, { status: 400 }) }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return Response.json({ error: 'Invalid request' }, { status: 400 })
  const { id, status, reviewNote } = input as Record<string, unknown>
  const note = typeof reviewNote === 'string' ? reviewNote.trim() : ''
  if (typeof id !== 'string' || id.length > 100 || (status !== 'approved' && status !== 'rejected') || note.length > 500) return Response.json({ error: 'Choose a valid review outcome and note.' }, { status: 400 })

  const result = await db.transaction(async (tx) => {
    const verifiedAt = new Date()
    const [payment] = await tx.update(videoPaymentRequests).set({ status, verifiedBy: reviewer.id, verifiedAt, reviewNote: note || null })
      .where(and(eq(videoPaymentRequests.id, id), eq(videoPaymentRequests.status, 'pending')))
      .returning({ id: videoPaymentRequests.id, userId: videoPaymentRequests.userId, planName: videoPaymentRequests.planName, billingInterval: videoPaymentRequests.billingInterval })
    if (!payment) return false
    if (status === 'approved') {
      const periodEnd = new Date(verifiedAt)
      periodEnd.setUTCMonth(periodEnd.getUTCMonth() + (payment.billingInterval === 'yearly' ? 12 : 1))
      await tx.insert(videoSubscriptions).values({ userId: payment.userId, status: 'active', currentPeriodStart: verifiedAt, currentPeriodEnd: periodEnd, currentPaymentRequestId: payment.id, updatedAt: verifiedAt })
        .onConflictDoUpdate({ target: videoSubscriptions.userId, set: { status: 'active', currentPeriodStart: verifiedAt, currentPeriodEnd: periodEnd, currentPaymentRequestId: payment.id, updatedAt: verifiedAt } })
    }
    return { userId: payment.userId, planName: payment.planName, billingInterval: payment.billingInterval }
  })
  if (!result) return Response.json({ error: 'This payment request has already been reviewed.' }, { status: 409 })
  await notifyUser(result.userId, status === 'approved' ? 'payment_approved' : 'payment_rejected', { plan: result.planName, period: result.billingInterval === 'yearly' ? 'one year' : 'one month', detail: note || 'Please contact support if you have questions.' }, '/account/subscription')
  return Response.json({ success: true })
}
