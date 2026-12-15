import { randomUUID } from 'node:crypto'
import { and, desc, eq, sql } from 'drizzle-orm'
import { authorizeUserMutation, getActiveUser } from '@/lib/access'
import { db } from '@/lib/db'
import { videoFundRequests, videoWallets } from '@/lib/admin-schema'
import { getPaymentSettings } from '@/lib/monetization'

export async function GET(request: Request) {
  const user = await getActiveUser(request)
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const [settings, wallets, requests] = await Promise.all([
    getPaymentSettings(),
    db.select({ balanceCents: videoWallets.balanceCents }).from(videoWallets).where(eq(videoWallets.userId, user.id)).limit(1),
    db.select({ id: videoFundRequests.id, amountCents: videoFundRequests.amountCents, currency: videoFundRequests.currency, paymentReference: videoFundRequests.paymentReference, status: videoFundRequests.status, reviewNote: videoFundRequests.reviewNote, createdAt: videoFundRequests.createdAt }).from(videoFundRequests).where(eq(videoFundRequests.userId, user.id)).orderBy(desc(videoFundRequests.createdAt)).limit(30),
  ])
  return Response.json({ settings: { currency: settings.currency, paymentInstructions: settings.paymentInstructions, paymentUrl: settings.paymentUrl, supportEmail: settings.supportEmail }, balanceCents: wallets[0]?.balanceCents ?? 0, requests: requests.map((item) => ({ ...item, createdAt: item.createdAt.toISOString() })) }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(request: Request) {
  const user = await authorizeUserMutation(request)
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  let input: unknown
  try { input = await request.json() } catch { return Response.json({ error: 'Invalid request' }, { status: 400 }) }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return Response.json({ error: 'Invalid request' }, { status: 400 })
  const values = input as Record<string, unknown>
  const amountCents = values.amountCents
  const paymentReference = typeof values.paymentReference === 'string' ? values.paymentReference.trim() : ''
  if (!Number.isInteger(amountCents) || (amountCents as number) < 1 || (amountCents as number) > 10000000 || paymentReference.length < 1 || paymentReference.length > 200) return Response.json({ error: 'Enter an amount from 0.01 to 100,000 and a payment reference up to 200 characters.' }, { status: 400 })
  const settings = await getPaymentSettings()
  if (!settings.paymentInstructions.trim()) return Response.json({ error: 'Payment instructions are not configured yet.' }, { status: 503 })
  const result = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${user.id}))`)
    const [pending] = await tx.select({ id: videoFundRequests.id }).from(videoFundRequests).where(and(eq(videoFundRequests.userId, user.id), eq(videoFundRequests.status, 'pending'))).limit(1)
    if (pending) return null
    const [created] = await tx.insert(videoFundRequests).values({ id: randomUUID(), userId: user.id, amountCents: amountCents as number, currency: settings.currency, paymentReference, status: 'pending' }).returning({ id: videoFundRequests.id })
    return created
  })
  if (!result) return Response.json({ error: 'You already have a funding request waiting for review.' }, { status: 409 })
  return Response.json({ success: true, id: result.id }, { status: 201 })
}
