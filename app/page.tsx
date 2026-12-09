import { VideoHome } from '@/components/video-home'
import { getPublishedVideos } from '@/lib/videos'

export const dynamic = 'force-dynamic'

export default async function Page() {
  const result = await getPublishedVideos()
  return <VideoHome videos={result.videos} catalogAvailable={result.available} />
}
