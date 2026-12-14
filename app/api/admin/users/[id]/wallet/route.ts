import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { authorizeMutation } from '@/lib/access'
import { db } from '@/lib/db'
import { authUsers, videoNotifications, videoWallets, videoWalletTransactions } from '@/lib/admin-schema'

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await authorizeMutation(request)
  if (!actor) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const { id: userId } = await params
  const [target] = await db.select({ id: authUsers.id }).from(authUsers).where(eq(authUsers.id, userId)).limit(1)
  if (!target) return Response.json({ error: 'Member not found.' }, { status: 404 })
  let input: unknown
  try { input = await request.json() } catch { return Response.json({ error: 'Invalid request' }, { status: 400 }) }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return Response.json({ error: 'Invalid request' }, { status: 400 })
  const values = input as Record<string, unknown>
  const amountCents = values.amountCents
  const note = typeof values.note === 'string' ? values.note.trim() : ''
  if (!Number.isInteger(amountCents) || (amountCents as number) === 0 || Math.abs(amountCents as number) > 10000000 || note.length > 500) return Response.json({ error: 'Enter an adjustment between 1¢ and $100,000 with an optional note.' }, { status: 400 })
  const adjustmentCents = amountCents as number

  const now = new Date()
  const result = await db.transaction(async (tx) => {
    await tx.insert(videoWallets).values({ userId, balanceCents: 0, updatedAt: now }).onConflictDoNothing()
    const [wallet] = await tx.select({ balanceCents: videoWallets.balanceCents }).from(videoWallets).where(eq(videoWallets.userId, userId)).for('update')
    const balanceAfterCents = wallet.balanceCents + adjustmentCents
    if (balanceAfterCents < 0) return null
    await tx.update(videoWallets).set({ balanceCents: balanceAfterCents, updatedAt: now }).where(eq(videoWallets.userId, userId))
    await tx.insert(videoWalletTransactions).values({ id: randomUUID(), userId, actorId: actor.id, kind: adjustmentCents > 0 ? 'admin_credit' : 'admin_debit', amountCents: adjustmentCents, balanceAfterCents, note: note || null, createdAt: now })
    await tx.insert(videoNotifications).values({ id: randomUUID(), userId, title: adjustmentCents > 0 ? 'Wallet credited' : 'Wallet adjusted', body: `${new Intl.NumberFormat('en', { style: 'currency', currency: 'USD' }).format(Math.abs(adjustmentCents) / 100)} was ${adjustmentCents > 0 ? 'added to' : 'deducted from'} your account balance.${note ? ` Note: ${note}` : ''}`, actionUrl: '/account/subscription', createdAt: now })
    return balanceAfterCents
  })
  if (result === null) return Response.json({ error: 'This adjustment would make the wallet balance negative.' }, { status: 409 })
  return Response.json({ success: true, balanceCents: result })
}
