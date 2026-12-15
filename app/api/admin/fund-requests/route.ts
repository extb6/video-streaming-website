import { randomUUID } from 'node:crypto'
import { and, desc, eq } from 'drizzle-orm'
import { authorizeMutation } from '@/lib/access'
import { getAdminUser } from '@/lib/admin-auth'
import { db } from '@/lib/db'
import { authUsers, videoFundRequests, videoNotifications, videoWalletTransactions, videoWallets } from '@/lib/admin-schema'

export async function GET(request: Request) {
  if (!(await getAdminUser(request))) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const requests = await db.select({ id: videoFundRequests.id, userId: videoFundRequests.userId, name: authUsers.name, email: authUsers.email, amountCents: videoFundRequests.amountCents, currency: videoFundRequests.currency, paymentReference: videoFundRequests.paymentReference, paymentMethod: videoFundRequests.paymentMethod, paymentStatus: videoFundRequests.paymentStatus, invoiceUrl: videoFundRequests.invoiceUrl, payCurrency: videoFundRequests.payCurrency, payAmount: videoFundRequests.payAmount, status: videoFundRequests.status, reviewNote: videoFundRequests.reviewNote, createdAt: videoFundRequests.createdAt }).from(videoFundRequests).leftJoin(authUsers, eq(videoFundRequests.userId, authUsers.id)).orderBy(desc(videoFundRequests.createdAt)).limit(250)
  return Response.json({ requests: requests.map((item) => ({ ...item, currency: item.currency.trim(), createdAt: item.createdAt.toISOString() })) }, { headers: { 'Cache-Control': 'no-store' } })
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
    const [existing] = await tx.select({ paymentMethod: videoFundRequests.paymentMethod }).from(videoFundRequests).where(eq(videoFundRequests.id, id)).for('update').limit(1)
    if (!existing) return null
    if (status === 'approved' && existing.paymentMethod === 'crypto') return { blocked: true as const }
    const now = new Date()
    const [funding] = await tx.update(videoFundRequests).set({ status, reviewedBy: reviewer.id, reviewedAt: now, reviewNote: note || null }).where(and(eq(videoFundRequests.id, id), eq(videoFundRequests.status, 'pending'))).returning({ id: videoFundRequests.id, userId: videoFundRequests.userId, amountCents: videoFundRequests.amountCents, currency: videoFundRequests.currency })
    if (!funding) return null
    if (status === 'approved') {
      await tx.insert(videoWallets).values({ userId: funding.userId, balanceCents: 0, updatedAt: now }).onConflictDoNothing()
      const [wallet] = await tx.select({ balanceCents: videoWallets.balanceCents }).from(videoWallets).where(eq(videoWallets.userId, funding.userId)).for('update')
      const balanceAfterCents = wallet.balanceCents + funding.amountCents
      await tx.update(videoWallets).set({ balanceCents: balanceAfterCents, updatedAt: now }).where(eq(videoWallets.userId, funding.userId))
      await tx.insert(videoWalletTransactions).values({ id: randomUUID(), userId: funding.userId, actorId: reviewer.id, kind: 'funding_credit', amountCents: funding.amountCents, balanceAfterCents, note: `Verified wallet funding · ${funding.currency} · ${note || 'Payment verified'}`, createdAt: now })
      await tx.insert(videoNotifications).values({ id: randomUUID(), userId: funding.userId, title: 'Wallet funded', body: `${new Intl.NumberFormat('en', { style: 'currency', currency: funding.currency }).format(funding.amountCents / 100)} has been added to your wallet.`, actionUrl: '/account/fund', createdAt: now })
    } else {
      await tx.insert(videoNotifications).values({ id: randomUUID(), userId: funding.userId, title: 'Funding request update', body: `Your wallet funding request was declined.${note ? ` ${note}` : ' Contact support if you have questions.'}`, actionUrl: '/account/fund', createdAt: now })
    }
    return { funding }
  })
  if (result && 'blocked' in result) return Response.json({ error: 'Crypto deposits are verified automatically by NOWPayments and cannot be credited manually.' }, { status: 409 })
  if (!result) return Response.json({ error: 'This funding request has already been reviewed.' }, { status: 409 })
  return Response.json({ success: true })
}
