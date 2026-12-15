import 'server-only'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { videoSiteSettings } from '@/lib/admin-schema'

export type SiteSettings = { projectName: string; tagline: string; description: string; logoUrl: string | null; supportEmail: string | null; videosPerRow: number; videosPerPage: number }

export const defaultSiteSettings = {
  projectName: 'cursory.click',
  tagline: 'Stories worth watching',
  description: 'Discover stories, save your watch history, and enjoy ad-free viewing with cursory.click Premium.',
  logoUrl: null as string | null,
  supportEmail: null as string | null,
  videosPerRow: 2,
  videosPerPage: 24,
}

export async function getSiteSettings() {
  const [settings] = await db.select({ projectName: videoSiteSettings.projectName, tagline: videoSiteSettings.tagline, description: videoSiteSettings.description, logoUrl: videoSiteSettings.logoUrl, supportEmail: videoSiteSettings.supportEmail, videosPerRow: videoSiteSettings.videosPerRow, videosPerPage: videoSiteSettings.videosPerPage }).from(videoSiteSettings).where(eq(videoSiteSettings.id, 1)).limit(1)
  return settings ?? defaultSiteSettings
}
