import { randomUUID } from 'node:crypto'
import { desc, eq } from 'drizzle-orm'
import { authorizeMutation } from '@/lib/access'
import { getAdminUser } from '@/lib/admin-auth'
import { db } from '@/lib/db'
import { videoAds } from '@/lib/admin-schema'

function validHttpsUrl(value: string) {
  try { const url = new URL(value); return url.protocol === 'https:' } catch { return false }
}

export async function GET(request: Request) {
  if (!(await getAdminUser(request))) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const ads = await db.select().from(videoAds).orderBy(desc(videoAds.createdAt)).limit(200)
  return Response.json({ ads: ads.map((ad) => ({ ...ad, startAt: ad.startAt?.toISOString() ?? null, endAt: ad.endAt?.toISOString() ?? null, createdAt: ad.createdAt.toISOString(), updatedAt: ad.updatedAt.toISOString() })) }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(request: Request) {
  const user = await authorizeMutation(request)
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  let input: unknown
  try { input = await request.json() } catch { return Response.json({ error: 'Invalid request' }, { status: 400 }) }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return Response.json({ error: 'Invalid request' }, { status: 400 })
  const fields = input as Record<string, unknown>
  const title = typeof fields.title === 'string' ? fields.title.trim() : ''
  const body = typeof fields.body === 'string' ? fields.body.trim() : ''
  const targetUrl = typeof fields.targetUrl === 'string' ? fields.targetUrl.trim() : ''
  const imageUrl = typeof fields.imageUrl === 'string' && fields.imageUrl.trim() ? fields.imageUrl.trim() : null
  const campaignCode = typeof fields.campaignCode === 'string' && fields.campaignCode.trim() ? fields.campaignCode.trim() : null
  const startAt = fields.startAt ? new Date(String(fields.startAt)) : null
  const endAt = fields.endAt ? new Date(String(fields.endAt)) : null
  if (!title || title.length > 120 || body.length > 2000 || targetUrl.length > 2048 || !validHttpsUrl(targetUrl) || (imageUrl && (imageUrl.length > 2048 || !validHttpsUrl(imageUrl))) || (campaignCode && campaignCode.length > 40) || (fields.status !== 'draft' && fields.status !== 'active' && fields.status !== 'paused') || (fields.startAt && (!startAt || Number.isNaN(startAt.getTime()))) || (fields.endAt && (!endAt || Number.isNaN(endAt.getTime()))) || (startAt && endAt && endAt <= startAt)) {
    return Response.json({ error: 'Check the title, link, dates, and campaign code.' }, { status: 400 })
  }
  const [ad] = await db.insert(videoAds).values({ id: randomUUID(), title, body, targetUrl, imageUrl, campaignCode, status: fields.status, startAt, endAt, createdBy: user.id, updatedAt: new Date() }).returning({ id: videoAds.id })
  return Response.json({ success: true, id: ad.id }, { status: 201 })
}

export async function PATCH(request: Request) {
  if (!(await authorizeMutation(request))) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  let input: unknown
  try { input = await request.json() } catch { return Response.json({ error: 'Invalid request' }, { status: 400 }) }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return Response.json({ error: 'Invalid request' }, { status: 400 })
  const { id, status } = input as Record<string, unknown>
  if (typeof id !== 'string' || id.length > 100 || (status !== 'draft' && status !== 'active' && status !== 'paused')) return Response.json({ error: 'Choose a valid campaign state.' }, { status: 400 })
  const [updated] = await db.update(videoAds).set({ status, updatedAt: new Date() }).where(eq(videoAds.id, id)).returning({ id: videoAds.id })
  if (!updated) return Response.json({ error: 'Campaign not found.' }, { status: 404 })
  return Response.json({ success: true })
}
