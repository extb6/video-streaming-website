import { VideoHome } from '@/components/video-home'
import { getPublishedVideos } from '@/lib/videos'
import { auth } from '@/lib/auth'
import { isUserSuspended, isVideoAdmin } from '@/lib/access'
import { getActiveVideoAd } from '@/lib/monetization'
import { headers } from 'next/headers'

export const dynamic = 'force-dynamic'

export default async function Page({ searchParams }: { searchParams: Promise<{ category?: string; published?: string }> }) {
  const [result, params] = await Promise.all([getPublishedVideos(), searchParams])
  let isAdmin = false
  let isAuthenticated = false
  let viewerId: string | null = null
  let viewerName = ''
  let viewerEmail = ''
  try {
    const session = await auth.api.getSession({ headers: await headers() })
    if (session?.user && !(await isUserSuspended(session.user.id))) {
      isAuthenticated = true
      viewerId = session.user.id
      viewerName = session.user.name
      viewerEmail = session.user.email
      isAdmin = await isVideoAdmin(session.user.id)
    }
  } catch (error) { console.error('Could not check current session', error) }
  let ad: Awaited<ReturnType<typeof getActiveVideoAd>> = null
  try { ad = await getActiveVideoAd(viewerId) } catch (error) { console.error('Could not load active video ad', error) }
  return <VideoHome videos={result.videos} categories={result.categories} catalogAvailable={result.available} ad={ad} settings={result.settings} initialCategory={params.category ?? 'All videos'} isAdmin={isAdmin} isAuthenticated={isAuthenticated} viewerName={viewerName} viewerEmail={viewerEmail} publishedVideoId={params.published} />
}
