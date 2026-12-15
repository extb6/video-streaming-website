import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { authorizeUserMutation, getActiveUser } from '@/lib/access'
import { db } from '@/lib/db'
import { videoKycSubmissions, videoPublisherRequests, videoPublishers } from '@/lib/admin-schema'
import { notifyUser } from '@/lib/notifications'
import { getKycStorage, KYC_DOCUMENT_TYPES, MAX_KYC_DOCUMENT_BYTES } from '@/lib/kyc-storage'

const idTypes = new Set(['passport', 'national_id', 'drivers_license', 'residence_permit'])
const allowedMimeTypes = new Set<string>(KYC_DOCUMENT_TYPES)

function matchesFileSignature(type: string, bytes: Uint8Array) {
  if (type === 'image/jpeg') return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  if (type === 'image/png') return bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  if (type === 'application/pdf') return new TextDecoder().decode(bytes.slice(0, 5)) === '%PDF-'
  return false
}

export async function GET(request: Request) {
  const user = await getActiveUser(request)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const [[kyc], [publisherRequest], [publisher]] = await Promise.all([
    db.select({ status: videoKycSubmissions.status, reviewNote: videoKycSubmissions.reviewNote, updatedAt: videoKycSubmissions.updatedAt }).from(videoKycSubmissions).where(eq(videoKycSubmissions.userId, user.id)).limit(1),
    db.select({ status: videoPublisherRequests.status, reviewNote: videoPublisherRequests.reviewNote, updatedAt: videoPublisherRequests.updatedAt }).from(videoPublisherRequests).where(eq(videoPublisherRequests.userId, user.id)).limit(1),
    db.select({ userId: videoPublishers.userId }).from(videoPublishers).where(eq(videoPublishers.userId, user.id)).limit(1),
  ])
  return NextResponse.json({ kyc: kyc ?? null, publisherRequest: publisherRequest ?? null, isPublisher: Boolean(publisher) }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(request: Request) {
  const user = await authorizeUserMutation(request)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  let input: unknown
  try { input = await request.json() } catch { return NextResponse.json({ error: 'Invalid request.' }, { status: 400 }) }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })
  const values = input as Record<string, unknown>

  if (values.action === 'prepare') {
    const legalName = typeof values.legalName === 'string' ? values.legalName.trim() : ''
    const countryCode = typeof values.countryCode === 'string' ? values.countryCode.trim().toUpperCase() : ''
    const idType = typeof values.idType === 'string' ? values.idType : ''
    const contentType = typeof values.contentType === 'string' ? values.contentType : ''
    const fileSize = values.fileSize
    if (legalName.length < 2 || legalName.length > 160 || !/^[A-Z]{2}$/.test(countryCode) || !idTypes.has(idType) || !allowedMimeTypes.has(contentType) || typeof fileSize !== 'number' || !Number.isSafeInteger(fileSize) || fileSize < 1 || fileSize > MAX_KYC_DOCUMENT_BYTES) {
      return NextResponse.json({ error: 'Enter valid identity details and choose a JPEG, PNG, or PDF document up to 10 MB.' }, { status: 400 })
    }
    const [existing] = await db.select({ status: videoKycSubmissions.status }).from(videoKycSubmissions).where(eq(videoKycSubmissions.userId, user.id)).limit(1)
    if (existing?.status === 'pending' || existing?.status === 'approved') return NextResponse.json({ error: 'Your verification is already submitted or approved.' }, { status: 409 })
    const extension = contentType === 'image/jpeg' ? 'jpg' : contentType === 'image/png' ? 'png' : 'pdf'
    const path = `kyc/${user.id}/${randomUUID()}.${extension}`
    const { data, error } = await getKycStorage().createSignedUploadUrl(path, { upsert: false })
    if (error || !data?.token) {
      console.error('Could not create a private KYC upload URL', error)
      return NextResponse.json({ error: 'Could not prepare a secure document upload.' }, { status: 503 })
    }
    return NextResponse.json({ path, token: data.token, bucket: 'frame-private-kyc' }, { headers: { 'Cache-Control': 'no-store' } })
  }

  if (values.action === 'discard') {
    const path = typeof values.path === 'string' ? values.path : ''
    if (!path.startsWith(`kyc/${user.id}/`) || !/^kyc\/[a-zA-Z0-9_-]+\/[0-9a-f-]+\.(jpg|png|pdf)$/i.test(path)) return NextResponse.json({ error: 'Invalid upload reference.' }, { status: 400 })
    const { error } = await getKycStorage().remove([path])
    if (error) return NextResponse.json({ error: 'Could not remove the incomplete document upload.' }, { status: 502 })
    return NextResponse.json({ success: true })
  }

  if (values.action === 'submit') {
    const legalName = typeof values.legalName === 'string' ? values.legalName.trim() : ''
    const countryCode = typeof values.countryCode === 'string' ? values.countryCode.trim().toUpperCase() : ''
    const idType = typeof values.idType === 'string' ? values.idType : ''
    const contentType = typeof values.contentType === 'string' ? values.contentType : ''
    const path = typeof values.path === 'string' ? values.path : ''
    if (legalName.length < 2 || legalName.length > 160 || !/^[A-Z]{2}$/.test(countryCode) || !idTypes.has(idType) || !allowedMimeTypes.has(contentType) || !path.startsWith(`kyc/${user.id}/`) || !/^kyc\/[a-zA-Z0-9_-]+\/[0-9a-f-]+\.(jpg|png|pdf)$/i.test(path)) {
      return NextResponse.json({ error: 'Invalid verification details or upload reference.' }, { status: 400 })
    }
    const { data: document, error: downloadError } = await getKycStorage().download(path)
    if (downloadError || !document || document.size < 1 || document.size > MAX_KYC_DOCUMENT_BYTES) {
      await getKycStorage().remove([path])
      return NextResponse.json({ error: 'The uploaded document is missing or exceeds the 10 MB limit.' }, { status: 400 })
    }
    const bytes = new Uint8Array(await document.arrayBuffer())
    if (!matchesFileSignature(contentType, bytes)) {
      await getKycStorage().remove([path])
      return NextResponse.json({ error: 'The document contents do not match the selected file type.' }, { status: 400 })
    }

    const now = new Date()
    try {
      const outcome = await db.transaction(async (tx) => {
        const [existing] = await tx.select({ id: videoKycSubmissions.id, status: videoKycSubmissions.status }).from(videoKycSubmissions).where(eq(videoKycSubmissions.userId, user.id)).for('update').limit(1)
        if (existing?.status === 'pending' || existing?.status === 'approved') return 'ALREADY_SUBMITTED'
        const record = { legalName, countryCode, idType, documentPath: path, status: 'pending', reviewNote: null, reviewedBy: null, reviewedAt: null, updatedAt: now }
        if (existing) await tx.update(videoKycSubmissions).set(record).where(eq(videoKycSubmissions.userId, user.id))
        else await tx.insert(videoKycSubmissions).values({ id: randomUUID(), userId: user.id, ...record, createdAt: now })
        return 'SUBMITTED'
      })
      if (outcome === 'ALREADY_SUBMITTED') {
        await getKycStorage().remove([path])
        return NextResponse.json({ error: 'Your verification is already submitted or approved.' }, { status: 409 })
      }
      return NextResponse.json({ success: true, status: 'pending' }, { headers: { 'Cache-Control': 'no-store' } })
    } catch (error) {
      await getKycStorage().remove([path])
      console.error('Could not save KYC submission', error)
      return NextResponse.json({ error: 'Could not submit verification. Please try again.' }, { status: 500 })
    }
  }

  if (values.action === 'publisher-request') {
    const displayName = typeof values.displayName === 'string' ? values.displayName.trim() : ''
    const bio = typeof values.bio === 'string' ? values.bio.trim() : ''
    if (displayName.length < 2 || displayName.length > 80 || bio.length > 1000) return NextResponse.json({ error: 'Enter a creator name (2–80 characters) and a bio no longer than 1,000 characters.' }, { status: 400 })
    const outcome = await db.transaction(async (tx) => {
      const [kyc] = await tx.select({ status: videoKycSubmissions.status }).from(videoKycSubmissions).where(eq(videoKycSubmissions.userId, user.id)).for('update').limit(1)
      if (kyc?.status !== 'approved') return 'KYC_REQUIRED'
      const [publisher] = await tx.select({ userId: videoPublishers.userId }).from(videoPublishers).where(eq(videoPublishers.userId, user.id)).limit(1)
      if (publisher) return 'ALREADY_PUBLISHER'
      const [existing] = await tx.select({ id: videoPublisherRequests.id, status: videoPublisherRequests.status }).from(videoPublisherRequests).where(eq(videoPublisherRequests.userId, user.id)).for('update').limit(1)
      if (existing?.status === 'pending' || existing?.status === 'approved') return 'ALREADY_REQUESTED'
      const now = new Date()
      const valuesToSave = { displayName, bio, status: 'pending', reviewNote: null, reviewedBy: null, reviewedAt: null, updatedAt: now }
      if (existing) await tx.update(videoPublisherRequests).set(valuesToSave).where(eq(videoPublisherRequests.userId, user.id))
      else await tx.insert(videoPublisherRequests).values({ id: randomUUID(), userId: user.id, ...valuesToSave, createdAt: now })
      return 'SUBMITTED'
    })
    if (outcome === 'KYC_REQUIRED') return NextResponse.json({ error: 'Complete identity verification before requesting publisher access.' }, { status: 403 })
    if (outcome === 'ALREADY_PUBLISHER' || outcome === 'ALREADY_REQUESTED') return NextResponse.json({ error: 'A publisher request is already approved or awaiting review.' }, { status: 409 })
    await notifyUser(user.id, 'publisher_request_received', {}, '/account/creator')
    return NextResponse.json({ success: true, status: 'pending' }, { headers: { 'Cache-Control': 'no-store' } })
  }

  return NextResponse.json({ error: 'Unknown creator action.' }, { status: 400 })
}
