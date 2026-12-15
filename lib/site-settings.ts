import 'server-only'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { videoSiteSettings } from '@/lib/admin-schema'

export type SiteSettings = { projectName: string; tagline: string; description: string; logoUrl: string | null; supportEmail: string | null; videosPerRow: number; videosPerPage: number; seoTitle: string; seoDescription: string; seoKeywords: string; seoSocialTitle: string; seoSocialDescription: string; seoImageUrl: string; canonicalUrl: string; socialFacebookUrl: string; socialInstagramUrl: string; socialYoutubeUrl: string; socialTiktokUrl: string; socialXUrl: string }

export const defaultSiteSettings: SiteSettings = {
  projectName: 'cursory.click',
  tagline: 'Stories worth watching',
  description: 'Discover stories, save your watch history, and enjoy ad-free viewing with cursory.click Premium.',
  logoUrl: null,
  supportEmail: null,
  videosPerRow: 2,
  videosPerPage: 24,
  seoTitle: 'cursory.click — Stories worth watching',
  seoDescription: 'Discover remarkable stories, follow independent creators, and stream the videos worth your time on cursory.click.',
  seoKeywords: 'video streaming, independent creators, stories, watch videos, short films',
  seoSocialTitle: 'Stories worth watching | cursory.click',
  seoSocialDescription: 'A home for remarkable videos and the creators who make them. Discover your next story on cursory.click.',
  seoImageUrl: '/seo-banner.png',
  canonicalUrl: '',
  socialFacebookUrl: '',
  socialInstagramUrl: '',
  socialYoutubeUrl: '',
  socialTiktokUrl: '',
  socialXUrl: '',
}

export async function getSiteSettings() {
  const [settings] = await db.select({
    projectName: videoSiteSettings.projectName,
    tagline: videoSiteSettings.tagline,
    description: videoSiteSettings.description,
    logoUrl: videoSiteSettings.logoUrl,
    supportEmail: videoSiteSettings.supportEmail,
    videosPerRow: videoSiteSettings.videosPerRow,
    videosPerPage: videoSiteSettings.videosPerPage,
    seoTitle: videoSiteSettings.seoTitle,
    seoDescription: videoSiteSettings.seoDescription,
    seoKeywords: videoSiteSettings.seoKeywords,
    seoSocialTitle: videoSiteSettings.seoSocialTitle,
    seoSocialDescription: videoSiteSettings.seoSocialDescription,
    seoImageUrl: videoSiteSettings.seoImageUrl,
    canonicalUrl: videoSiteSettings.canonicalUrl,
    socialFacebookUrl: videoSiteSettings.socialFacebookUrl,
    socialInstagramUrl: videoSiteSettings.socialInstagramUrl,
    socialYoutubeUrl: videoSiteSettings.socialYoutubeUrl,
    socialTiktokUrl: videoSiteSettings.socialTiktokUrl,
    socialXUrl: videoSiteSettings.socialXUrl,
  }).from(videoSiteSettings).where(eq(videoSiteSettings.id, 1)).limit(1)
  return settings ?? defaultSiteSettings
}
