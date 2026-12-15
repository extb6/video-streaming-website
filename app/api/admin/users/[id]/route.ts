import { randomUUID } from 'node:crypto'
import { and, count, desc, eq, inArray, ne, sql } from 'drizzle-orm'
import { authorizeMutation } from '@/lib/access'
import { getAdminUser } from '@/lib/admin-auth'
import { db } from '@/lib/db'
import { authUsers, videoAdmins, videoKycSubmissions, videoMemberStatus, videoNotifications, videoPaymentRequests, videoPublisherRequests, videoPublishers, videoReactions, videoSubscriptions, videoWallets, videoWalletTransactions, videoWatchHistory } from '@/lib/admin-schema'
import { videos } from '@/lib/videos'
import { deleteVideoAssets } from '@/lib/video-storage'
import { deleteKycDocument } from '@/lib/kyc-storage'

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getAdminUser(request))) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  const [user] = await db.select({ id: authUsers.id, name: authUsers.name, email: authUsers.email, emailVerified: authUsers.emailVerified, createdAt: authUsers.createdAt }).from(authUsers).where(eq(authUsers.id, id)).limit(1)
  if (!user) return Response.json({ error: 'Member not found.' }, { status: 404 })
  const [[wallet], [subscription], [status], [admin], transactions, history, paymentRequests] = await Promise.all([
    db.select({ balanceCents: videoWallets.balanceCents }).from(videoWallets).where(eq(videoWallets.userId, id)).limit(1),
    db.select({ status: videoSubscriptions.status, currentPeriodEnd: videoSubscriptions.currentPeriodEnd }).from(videoSubscriptions).where(eq(videoSubscriptions.userId, id)).limit(1),
    db.select({ status: videoMemberStatus.status, note: videoMemberStatus.note }).from(videoMemberStatus).where(eq(videoMemberStatus.userId, id)).limit(1),
    db.select({ userId: videoAdmins.userId }).from(videoAdmins).where(eq(videoAdmins.userId, id)).limit(1),
    db.select({ id: videoWalletTransactions.id, kind: videoWalletTransactions.kind, amountCents: videoWalletTransactions.amountCents, balanceAfterCents: videoWalletTransactions.balanceAfterCents, note: videoWalletTransactions.note, createdAt: videoWalletTransactions.createdAt }).from(videoWalletTransactions).where(eq(videoWalletTransactions.userId, id)).orderBy(desc(videoWalletTransactions.createdAt)).limit(25),
    db.select({ videoId: videoWatchHistory.videoId, title: videos.title, category: videos.category, watchedAt: videoWatchHistory.watchedAt }).from(videoWatchHistory).leftJoin(videos, eq(videoWatchHistory.videoId, videos.id)).where(eq(videoWatchHistory.userId, id)).orderBy(desc(videoWatchHistory.watchedAt)).limit(20),
    db.select({ id: videoPaymentRequests.id, amountCents: videoPaymentRequests.amountCents, currency: videoPaymentRequests.currency, status: videoPaymentRequests.status, createdAt: videoPaymentRequests.createdAt }).from(videoPaymentRequests).where(eq(videoPaymentRequests.userId, id)).orderBy(desc(videoPaymentRequests.createdAt)).limit(20),
  ])
  return Response.json({ user: { ...user, createdAt: user.createdAt.toISOString() }, isAdmin: Boolean(admin), status: status?.status ?? 'active', statusNote: status?.note ?? '', balanceCents: wallet?.balanceCents ?? 0, subscription: subscription ? { status: subscription.status, currentPeriodEnd: subscription.currentPeriodEnd?.toISOString() ?? null } : { status: 'free', currentPeriodEnd: null }, transactions: transactions.map((item) => ({ ...item, createdAt: item.createdAt.toISOString() })), history: history.map((item) => ({ ...item, watchedAt: item.watchedAt.toISOString() })), paymentRequests: paymentRequests.map((item) => ({ ...item, createdAt: item.createdAt.toISOString() })) }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await authorizeMutation(request)
  if (!actor) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  const [target] = await db.select({ id: authUsers.id }).from(authUsers).where(eq(authUsers.id, id)).limit(1)
  if (!target) return Response.json({ error: 'Member not found.' }, { status: 404 })
  let input: unknown
  try { input = await request.json() } catch { return Response.json({ error: 'Invalid request' }, { status: 400 }) }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return Response.json({ error: 'Invalid request' }, { status: 400 })
  const values = input as Record<string, unknown>
  const updates: { name?: string; email?: string; emailVerified?: boolean; updatedAt?: Date } = {}
  if ('name' in values) {
    if (typeof values.name !== 'string' || !values.name.trim() || values.name.trim().length > 100) return Response.json({ error: 'Name must be 1–100 characters.' }, { status: 400 })
    updates.name = values.name.trim()
  }
  if ('email' in values) {
    if (typeof values.email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim()) || values.email.trim().length > 254) return Response.json({ error: 'Enter a valid email address.' }, { status: 400 })
    const email = values.email.trim().toLowerCase()
    const [existing] = await db.select({ id: authUsers.id }).from(authUsers).where(and(eq(authUsers.email, email), ne(authUsers.id, id))).limit(1)
    if (existing) return Response.json({ error: 'That email address is already in use.' }, { status: 409 })
    updates.email = email
    updates.emailVerified = false
  }
  const hasAdminChange = typeof values.admin === 'boolean'
  const hasStatusChange = values.status === 'active' || values.status === 'suspended'
  const hasPremiumChange = typeof values.premium === 'boolean'
  if (('admin' in values && !hasAdminChange) || ('status' in values && !hasStatusChange) || ('premium' in values && !hasPremiumChange) || (!Object.keys(updates).length && !hasAdminChange && !hasStatusChange && !hasPremiumChange)) return Response.json({ error: 'No valid member changes provided.' }, { status: 400 })
  if (id === actor.id && ((hasAdminChange && values.admin === false) || (hasStatusChange && values.status === 'suspended'))) return Response.json({ error: 'You cannot remove your own administrator access or suspend your own account.' }, { status: 409 })
  if (hasStatusChange && values.status === 'suspended') {
    const [admin] = await db.select({ userId: videoAdmins.userId }).from(videoAdmins).where(eq(videoAdmins.userId, id)).limit(1)
    if (admin) return Response.json({ error: 'Remove administrator access before suspending this account.' }, { status: 409 })
  }
  try {
    await db.transaction(async (tx) => {
      if (Object.keys(updates).length) await tx.update(authUsers).set({ ...updates, updatedAt: new Date() }).where(eq(authUsers.id, id))
      if (hasAdminChange) {
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext('frame-video-admins'))`)
        if (values.admin === true) {
          await tx.insert(videoAdmins).values({ userId: id }).onConflictDoNothing()
          await tx.update(authUsers).set({ role: 'admin', updatedAt: new Date() }).where(eq(authUsers.id, id))
        } else {
          const [adminCount] = await tx.select({ value: count() }).from(videoAdmins)
          const [isAdmin] = await tx.select({ userId: videoAdmins.userId }).from(videoAdmins).where(eq(videoAdmins.userId, id)).limit(1)
          if (isAdmin && adminCount.value <= 1) throw new Error('LAST_ADMIN')
          await tx.delete(videoAdmins).where(eq(videoAdmins.userId, id))
          await tx.update(authUsers).set({ role: 'user', updatedAt: new Date() }).where(eq(authUsers.id, id))
        }
      }
      if (hasStatusChange) await tx.insert(videoMemberStatus).values({ userId: id, status: values.status as string, note: typeof values.note === 'string' ? values.note.trim().slice(0, 500) || null : null, updatedBy: actor.id, updatedAt: new Date() }).onConflictDoUpdate({ target: videoMemberStatus.userId, set: { status: values.status as string, note: typeof values.note === 'string' ? values.note.trim().slice(0, 500) || null : null, updatedBy: actor.id, updatedAt: new Date() } })
      if (hasStatusChange && values.status === 'suspended') await tx.execute(sql`delete from public."session" where "userId" = ${id}`)
      if (hasPremiumChange) {
        const now = new Date()
        if (values.premium === true) {
          const periodEnd = new Date(now)
          periodEnd.setUTCMonth(periodEnd.getUTCMonth() + 1)
          await tx.insert(videoSubscriptions).values({ userId: id, status: 'active', currentPeriodStart: now, currentPeriodEnd: periodEnd, currentPaymentRequestId: null, updatedAt: now }).onConflictDoUpdate({ target: videoSubscriptions.userId, set: { status: 'active', currentPeriodStart: now, currentPeriodEnd: periodEnd, currentPaymentRequestId: null, updatedAt: now } })
        } else {
          await tx.update(videoSubscriptions).set({ status: 'canceled', currentPeriodEnd: now, updatedAt: now }).where(eq(videoSubscriptions.userId, id))
        }
        await tx.insert(videoNotifications).values({ id: randomUUID(), userId: id, title: values.premium ? 'Premium access granted' : 'Premium access updated', body: values.premium ? 'An administrator granted one month of Premium access.' : 'Your Premium membership was ended by an administrator.', actionUrl: '/account/subscription', createdAt: now })
      }
    })
  } catch (error) {
    if (error instanceof Error && error.message === 'LAST_ADMIN') return Response.json({ error: 'Keep at least one administrator.' }, { status: 409 })
    console.error('Could not update member details', error)
    return Response.json({ error: 'Could not update member details.' }, { status: 500 })
  }
  return Response.json({ success: true })
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await authorizeMutation(request)
  if (!actor) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  if (id === actor.id) return Response.json({ error: 'You cannot delete your own account from this screen.' }, { status: 409 })
  const [target] = await db.select({ id: authUsers.id }).from(authUsers).where(eq(authUsers.id, id)).limit(1)
  if (!target) return Response.json({ error: 'Member not found.' }, { status: 404 })
  const [admin] = await db.select({ userId: videoAdmins.userId }).from(videoAdmins).where(eq(videoAdmins.userId, id)).limit(1)
  if (admin) return Response.json({ error: 'Remove administrator access before deleting this account.' }, { status: 409 })
  const ownedVideos = await db.select({ id: videos.id, blobPath: videos.blobPath, thumbnailBlobPath: videos.thumbnailBlobPath }).from(videos).where(eq(videos.userId, id))
  const [kyc] = await db.select({ documentPath: videoKycSubmissions.documentPath }).from(videoKycSubmissions).where(eq(videoKycSubmissions.userId, id)).limit(1)
  try {
    if (ownedVideos.length) await deleteVideoAssets(ownedVideos.flatMap((video) => [video.blobPath, video.thumbnailBlobPath]))
    if (kyc?.documentPath) await deleteKycDocument(kyc.documentPath)
  } catch (error) {
    console.error('Could not remove member files', error)
    return Response.json({ error: 'Member files could not be removed. The account was not deleted.' }, { status: 502 })
  }
  await db.transaction(async (tx) => {
    await tx.delete(videoWatchHistory).where(eq(videoWatchHistory.userId, id))
    await tx.delete(videoNotifications).where(eq(videoNotifications.userId, id))
    await tx.delete(videoPaymentRequests).where(eq(videoPaymentRequests.userId, id))
    await tx.delete(videoWalletTransactions).where(eq(videoWalletTransactions.userId, id))
    await tx.delete(videoWallets).where(eq(videoWallets.userId, id))
    await tx.delete(videoSubscriptions).where(eq(videoSubscriptions.userId, id))
    await tx.delete(videoMemberStatus).where(eq(videoMemberStatus.userId, id))
    await tx.delete(videoKycSubmissions).where(eq(videoKycSubmissions.userId, id))
    await tx.delete(videoPublisherRequests).where(eq(videoPublisherRequests.userId, id))
    await tx.delete(videoPublishers).where(eq(videoPublishers.userId, id))
    await tx.delete(videoReactions).where(eq(videoReactions.userId, id))
    if (ownedVideos.length) {
      await tx.delete(videoReactions).where(inArray(videoReactions.videoId, ownedVideos.map((video) => video.id)))
      await tx.delete(videos).where(eq(videos.userId, id))
    }
    await tx.delete(authUsers).where(eq(authUsers.id, id))
  })
  return Response.json({ success: true })
}
