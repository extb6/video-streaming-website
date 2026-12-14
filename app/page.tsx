import { VideoHome } from '@/components/video-home'
import { getPublishedVideos } from '@/lib/videos'
import { auth } from '@/lib/auth'
import { isVideoAdmin } from '@/lib/access'
import { getActiveVideoAd } from '@/lib/monetization'
import { headers } from 'next/headers'

export const dynamic = 'force-dynamic'

export default async function Page() {
  const result = await getPublishedVideos()
  let isAdmin = false
  let isAuthenticated = false
  let viewerId: string | null = null
  try {
    const session = await auth.api.getSession({ headers: await headers() })
    if (session?.user) {
      isAuthenticated = true
      viewerId = session.user.id
      isAdmin = await isVideoAdmin(session.user.id)
    }
  } catch (error) { console.error('Could not check current session', error) }
  const ad = await getActiveVideoAd(viewerId)
  return <VideoHome videos={result.videos} categories={result.categories} catalogAvailable={result.available} ad={ad} isAdmin={isAdmin} isAuthenticated={isAuthenticated} />
}
