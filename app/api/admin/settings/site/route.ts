import { eq } from 'drizzle-orm'
import { authorizeMutation } from '@/lib/access'
import { getAdminUser } from '@/lib/admin-auth'
import { db } from '@/lib/db'
import { videoSiteSettings } from '@/lib/admin-schema'

function validImageUrl(value: string) {
  if (value.startsWith('/')) return !value.startsWith('//') && !value.includes('..')
  try { return new URL(value).protocol === 'https:' } catch { return false }
}

function validSocialUrl(value: string) {
  if (!value) return true
  try { return new URL(value).protocol === 'https:' && value.length <= 2048 } catch { return false }
}

export async function GET(request: Request) {
  if (!(await getAdminUser(request))) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const [settings] = await db.select().from(videoSiteSettings).where(eq(videoSiteSettings.id, 1)).limit(1)
  return Response.json({ settings: settings ?? null }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function PUT(request: Request) {
  const actor = await authorizeMutation(request)
  if (!actor) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  let input: unknown
  try { input = await request.json() } catch { return Response.json({ error: 'Invalid request' }, { status: 400 }) }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return Response.json({ error: 'Invalid request' }, { status: 400 })
  const values = input as Record<string, unknown>
  const projectName = typeof values.projectName === 'string' ? values.projectName.trim() : ''
  const tagline = typeof values.tagline === 'string' ? values.tagline.trim() : ''
  const description = typeof values.description === 'string' ? values.description.trim() : ''
  const logoUrl = typeof values.logoUrl === 'string' && values.logoUrl.trim() ? values.logoUrl.trim() : null
  const supportEmail = typeof values.supportEmail === 'string' && values.supportEmail.trim() ? values.supportEmail.trim().toLowerCase() : null
  const socialFacebookUrl = typeof values.socialFacebookUrl === 'string' ? values.socialFacebookUrl.trim() : ''
  const socialInstagramUrl = typeof values.socialInstagramUrl === 'string' ? values.socialInstagramUrl.trim() : ''
  const socialYoutubeUrl = typeof values.socialYoutubeUrl === 'string' ? values.socialYoutubeUrl.trim() : ''
  const socialTiktokUrl = typeof values.socialTiktokUrl === 'string' ? values.socialTiktokUrl.trim() : ''
  const socialXUrl = typeof values.socialXUrl === 'string' ? values.socialXUrl.trim() : ''
  const socialUrls = [socialFacebookUrl, socialInstagramUrl, socialYoutubeUrl, socialTiktokUrl, socialXUrl]
  const videosPerRow = values.videosPerRow
  const videosPerPage = values.videosPerPage
  if (!projectName || projectName.length > 80 || !tagline || tagline.length > 160 || !description || description.length > 500 || (logoUrl && (logoUrl.length > 2048 || !validImageUrl(logoUrl))) || (supportEmail && (supportEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supportEmail))) || socialUrls.some((url) => !validSocialUrl(url)) || !Number.isInteger(videosPerRow) || (videosPerRow as number) < 1 || (videosPerRow as number) > 6 || !Number.isInteger(videosPerPage) || (videosPerPage as number) < 4 || (videosPerPage as number) > 100) return Response.json({ error: 'Check the project details, contact email, image and social URLs, and catalog display settings.' }, { status: 400 })
  const now = new Date()
  await db.insert(videoSiteSettings).values({ id: 1, projectName, tagline, description, logoUrl, supportEmail, videosPerRow: videosPerRow as number, videosPerPage: videosPerPage as number, socialFacebookUrl, socialInstagramUrl, socialYoutubeUrl, socialTiktokUrl, socialXUrl, updatedBy: actor.id, updatedAt: now }).onConflictDoUpdate({ target: videoSiteSettings.id, set: { projectName, tagline, description, logoUrl, supportEmail, videosPerRow: videosPerRow as number, videosPerPage: videosPerPage as number, socialFacebookUrl, socialInstagramUrl, socialYoutubeUrl, socialTiktokUrl, socialXUrl, updatedBy: actor.id, updatedAt: now } })
  return Response.json({ success: true })
}
