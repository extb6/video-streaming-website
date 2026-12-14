import { VideoHome } from '@/components/video-home'
import { getPublishedVideos } from '@/lib/videos'
import { auth } from '@/lib/auth'
import { isVideoAdmin } from '@/lib/access'
import { headers } from 'next/headers'

export const dynamic = 'force-dynamic'

export default async function Page() {
  const result = await getPublishedVideos()
  let isAdmin = false
  let isAuthenticated = false
  try {
    const session = await auth.api.getSession({ headers: await headers() })
    if (session?.user) {
      isAuthenticated = true
      isAdmin = await isVideoAdmin(session.user.id)
    }
  } catch (error) { console.error('Could not check current session', error) }
  return <VideoHome videos={result.videos} categories={result.categories} catalogAvailable={result.available} isAdmin={isAdmin} isAuthenticated={isAuthenticated} />
}
