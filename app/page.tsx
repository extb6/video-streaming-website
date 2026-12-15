import { VideoHome } from '@/components/video-home'
import { getPublishedVideos } from '@/lib/videos'
import { getPublishedAnnouncements } from '@/lib/announcements'
import { auth } from '@/lib/auth'
import { isUserSuspended, isVideoAdmin } from '@/lib/access'
import { getActiveVideoAd } from '@/lib/monetization'
import { headers } from 'next/headers'

export const dynamic = 'force-dynamic'

export default async function Page({ searchParams }: { searchParams: Promise<{ category?: string; published?: string }> }) {
  const [result, announcements, params] = await Promise.all([getPublishedVideos(), getPublishedAnnouncements(), searchParams])
  let isAdmin = false
  let isAuthenticated = false
  let viewerId: string | null = null
  let viewerName = ''
  let viewerEmail = ''
  let viewerImageUrl: string | null = null
  try {
    const session = await auth.api.getSession({ headers: await headers() })
    if (session?.user && !(await isUserSuspended(session.user.id))) {
      isAuthenticated = true
      viewerId = session.user.id
      viewerName = session.user.name
      viewerEmail = session.user.email
      viewerImageUrl = session.user.image ?? null
      isAdmin = await isVideoAdmin(session.user.id)
    }
  } catch (error) { console.error('Could not check current session', error) }
  let ad: Awaited<ReturnType<typeof getActiveVideoAd>> = null
  try { ad = await getActiveVideoAd(viewerId) } catch (error) { console.error('Could not load active video ad', error) }
  return <VideoHome videos={result.videos} categories={result.categories} catalogAvailable={result.available} ad={ad} settings={result.settings} initialAnnouncements={announcements} initialCategory={params.category ?? 'All videos'} isAdmin={isAdmin} isAuthenticated={isAuthenticated} viewerName={viewerName} viewerEmail={viewerEmail} viewerImageUrl={viewerImageUrl} publishedVideoId={params.published} />
}
