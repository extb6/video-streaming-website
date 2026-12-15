import { and, desc, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { randomUUID } from 'node:crypto'
import { getAdminUser } from '@/lib/admin-auth'
import { authorizeMutation } from '@/lib/access'
import { db } from '@/lib/db'
import { authUsers, videoKycSubmissions, videoPublisherRequests, videoPublishers } from '@/lib/admin-schema'
import { notifyUser } from '@/lib/notifications'
import { deleteKycDocument, getKycStorage } from '@/lib/kyc-storage'

export async function GET(request: Request) {
  if (!(await getAdminUser(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const documentId = new URL(request.url).searchParams.get('documentId')
  if (documentId) {
    const [submission] = await db.select({ status: videoKycSubmissions.status, documentPath: videoKycSubmissions.documentPath }).from(videoKycSubmissions).where(eq(videoKycSubmissions.id, documentId)).limit(1)
    if (!submission || submission.status !== 'pending' || !submission.documentPath) return NextResponse.json({ error: 'This identity document is no longer available for review.' }, { status: 404 })
    const { data, error } = await getKycStorage().createSignedUrl(submission.documentPath, 180, { download: true })
    if (error || !data?.signedUrl) return NextResponse.json({ error: 'Could not prepare a secure document link.' }, { status: 503 })
    return NextResponse.json({ url: data.signedUrl }, { headers: { 'Cache-Control': 'no-store, private' } })
  }

  const [kyc, publisherRequests] = await Promise.all([
    db.select({ id: videoKycSubmissions.id, userId: videoKycSubmissions.userId, legalName: videoKycSubmissions.legalName, countryCode: videoKycSubmissions.countryCode, idType: videoKycSubmissions.idType, status: videoKycSubmissions.status, reviewNote: videoKycSubmissions.reviewNote, createdAt: videoKycSubmissions.createdAt, userName: authUsers.name, email: authUsers.email }).from(videoKycSubmissions).leftJoin(authUsers, eq(videoKycSubmissions.userId, authUsers.id)).orderBy(desc(videoKycSubmissions.createdAt)).limit(200),
    db.select({ id: videoPublisherRequests.id, userId: videoPublisherRequests.userId, displayName: videoPublisherRequests.displayName, bio: videoPublisherRequests.bio, status: videoPublisherRequests.status, reviewNote: videoPublisherRequests.reviewNote, createdAt: videoPublisherRequests.createdAt, userName: authUsers.name, email: authUsers.email, kycStatus: videoKycSubmissions.status }).from(videoPublisherRequests).leftJoin(authUsers, eq(videoPublisherRequests.userId, authUsers.id)).leftJoin(videoKycSubmissions, eq(videoPublisherRequests.userId, videoKycSubmissions.userId)).orderBy(desc(videoPublisherRequests.createdAt)).limit(200),
  ])
  return NextResponse.json({ kyc: kyc.map((item) => ({ ...item, createdAt: item.createdAt.toISOString() })), publisherRequests: publisherRequests.map((item) => ({ ...item, createdAt: item.createdAt.toISOString() })) }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(request: Request) {
  const actor = await authorizeMutation(request)
  if (!actor) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  let input: unknown
  try { input = await request.json() } catch { return NextResponse.json({ error: 'Invalid request.' }, { status: 400 }) }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })
  const values = input as Record<string, unknown>
  const type = values.type
  const id = typeof values.id === 'string' ? values.id : ''
  const decision = values.decision
  const note = typeof values.note === 'string' ? values.note.trim() : ''
  if ((type !== 'kyc' && type !== 'publisher') || !id || id.length > 80 || (decision !== 'approved' && decision !== 'rejected') || note.length > 500) return NextResponse.json({ error: 'Choose a valid review decision and note.' }, { status: 400 })
  const now = new Date()

  try {
    if (type === 'kyc') {
      const result = await db.transaction(async (tx) => {
        const [submission] = await tx.select({ status: videoKycSubmissions.status, documentPath: videoKycSubmissions.documentPath }).from(videoKycSubmissions).where(eq(videoKycSubmissions.id, id)).for('update').limit(1)
        if (!submission || submission.status !== 'pending' || !submission.documentPath) return 'NOT_PENDING'
        await deleteKycDocument(submission.documentPath)
        await tx.update(videoKycSubmissions).set({ status: decision, reviewNote: note || null, documentPath: null, reviewedBy: actor.id, reviewedAt: now, updatedAt: now }).where(and(eq(videoKycSubmissions.id, id), eq(videoKycSubmissions.status, 'pending')))
        return 'UPDATED'
      })
      if (result === 'NOT_PENDING') return NextResponse.json({ error: 'This verification was already reviewed or is unavailable.' }, { status: 409 })
      const [submission] = await db.select({ userId: videoKycSubmissions.userId }).from(videoKycSubmissions).where(eq(videoKycSubmissions.id, id)).limit(1)
      if (submission) await notifyUser(submission.userId, decision === 'approved' ? 'kyc_approved' : 'kyc_rejected', { detail: note || 'Please review your submission and contact support if you need help.' }, '/account/creator')
      return NextResponse.json({ success: true, documentDeleted: true }, { headers: { 'Cache-Control': 'no-store' } })
    }

    const result = await db.transaction(async (tx) => {
      const [application] = await tx.select({ userId: videoPublisherRequests.userId, status: videoPublisherRequests.status }).from(videoPublisherRequests).where(eq(videoPublisherRequests.id, id)).for('update').limit(1)
      if (!application || application.status !== 'pending') return 'NOT_PENDING'
      if (decision === 'approved') {
        const [kyc] = await tx.select({ status: videoKycSubmissions.status }).from(videoKycSubmissions).where(eq(videoKycSubmissions.userId, application.userId)).limit(1)
        if (kyc?.status !== 'approved') return 'KYC_REQUIRED'
        await tx.insert(videoPublishers).values({ userId: application.userId, approvedBy: actor.id, approvedAt: now }).onConflictDoNothing()
      }
      await tx.update(videoPublisherRequests).set({ status: decision, reviewNote: note || null, reviewedBy: actor.id, reviewedAt: now, updatedAt: now }).where(and(eq(videoPublisherRequests.id, id), eq(videoPublisherRequests.status, 'pending')))
      return application.userId
    })
    if (result === 'NOT_PENDING') return NextResponse.json({ error: 'This publisher request was already reviewed.' }, { status: 409 })
    if (result === 'KYC_REQUIRED') return NextResponse.json({ error: 'Publisher access cannot be approved without approved identity verification.' }, { status: 409 })
    await notifyUser(result, decision === 'approved' ? 'publisher_approved' : 'publisher_rejected', { detail: note || 'Please contact support if you have questions.' }, '/account/creator')
    return NextResponse.json({ success: true }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('Creator review failed', error)
    return NextResponse.json({ error: 'Could not complete this review. Please retry.' }, { status: 500 })
  }
}
