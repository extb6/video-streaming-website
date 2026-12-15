import { eq } from 'drizzle-orm'
import { authorizeMutation } from '@/lib/access'
import { getAdminUser } from '@/lib/admin-auth'
import { db } from '@/lib/db'
import { videoSiteSettings } from '@/lib/admin-schema'
import { defaultSiteSettings } from '@/lib/site-settings'

const defaultSeoSettings = {
  seoTitle: 'cursory.click — Stories worth watching',
  seoDescription: 'Discover remarkable stories, follow independent creators, and stream the videos worth your time on cursory.click.',
  seoKeywords: 'video streaming, independent creators, stories, watch videos, short films',
  seoSocialTitle: 'Stories worth watching | cursory.click',
  seoSocialDescription: 'A home for remarkable videos and the creators who make them. Discover your next story on cursory.click.',
  seoImageUrl: '/seo-banner.png',
  canonicalUrl: '',
}

function isImageUrl(value: string) {
  if (value.startsWith('/')) return !value.startsWith('//') && !value.includes('..')
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password
  } catch {
    return false
  }
}

function isCanonicalUrl(value: string) {
  if (!value) return true
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password && url.pathname === '/' && !url.search && !url.hash
  } catch {
    return false
  }
}

export async function GET(request: Request) {
  if (!(await getAdminUser(request))) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const [settings] = await db.select({
    seoTitle: videoSiteSettings.seoTitle,
    seoDescription: videoSiteSettings.seoDescription,
    seoKeywords: videoSiteSettings.seoKeywords,
    seoSocialTitle: videoSiteSettings.seoSocialTitle,
    seoSocialDescription: videoSiteSettings.seoSocialDescription,
    seoImageUrl: videoSiteSettings.seoImageUrl,
    canonicalUrl: videoSiteSettings.canonicalUrl,
  }).from(videoSiteSettings).where(eq(videoSiteSettings.id, 1)).limit(1)
  return Response.json({ settings: settings ?? defaultSeoSettings }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function PUT(request: Request) {
  const actor = await authorizeMutation(request)
  if (!actor) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  let input: unknown
  try { input = await request.json() } catch { return Response.json({ error: 'Invalid request' }, { status: 400 }) }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return Response.json({ error: 'Invalid request' }, { status: 400 })
  const values = input as Record<string, unknown>
  const seoTitle = typeof values.seoTitle === 'string' ? values.seoTitle.trim() : ''
  const seoDescription = typeof values.seoDescription === 'string' ? values.seoDescription.trim() : ''
  const seoKeywords = typeof values.seoKeywords === 'string' ? values.seoKeywords.trim() : ''
  const seoSocialTitle = typeof values.seoSocialTitle === 'string' ? values.seoSocialTitle.trim() : ''
  const seoSocialDescription = typeof values.seoSocialDescription === 'string' ? values.seoSocialDescription.trim() : ''
  const seoImageUrl = typeof values.seoImageUrl === 'string' ? values.seoImageUrl.trim() : ''
  const canonicalUrl = typeof values.canonicalUrl === 'string' ? values.canonicalUrl.trim().replace(/\/$/, '') : ''

  if (!seoTitle || seoTitle.length > 70 || !seoDescription || seoDescription.length > 300 || seoKeywords.length > 1200 || !seoSocialTitle || seoSocialTitle.length > 70 || !seoSocialDescription || seoSocialDescription.length > 300 || !seoImageUrl || seoImageUrl.length > 2048 || !isImageUrl(seoImageUrl) || canonicalUrl.length > 2048 || !isCanonicalUrl(canonicalUrl)) {
    return Response.json({ error: 'Review the SEO copy, image URL, and canonical URL. Titles are limited to 70 characters and descriptions to 300.' }, { status: 400 })
  }

  const now = new Date()
  await db.insert(videoSiteSettings).values({
    id: 1,
    ...defaultSiteSettings,
    ...defaultSeoSettings,
    seoTitle,
    seoDescription,
    seoKeywords,
    seoSocialTitle,
    seoSocialDescription,
    seoImageUrl,
    canonicalUrl,
    updatedBy: actor.id,
    updatedAt: now,
  }).onConflictDoUpdate({ target: videoSiteSettings.id, set: {
    seoTitle,
    seoDescription,
    seoKeywords,
    seoSocialTitle,
    seoSocialDescription,
    seoImageUrl,
    canonicalUrl,
    updatedBy: actor.id,
    updatedAt: now,
  } })

  return Response.json({ success: true })
}
