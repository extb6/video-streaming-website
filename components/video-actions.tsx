import Link from 'next/link'
import { MessageCircle } from 'lucide-react'
import { VideoReactions } from '@/components/video-reactions'
import { VideoShareButton } from '@/components/video-share-button'

export function VideoActions({ videoId, title, commentCount, commentsHref }: { videoId: string; title: string; commentCount: number; commentsHref: string }) {
  return <div className="video-actions" role="group" aria-label="Video actions">
    <VideoReactions videoId={videoId} compact />
    <Link className="video-action-button" href={commentsHref} aria-label={`View ${commentCount} comments`}>
      <MessageCircle aria-hidden="true" size={16} /><span>{commentCount}</span>
    </Link>
    <VideoShareButton videoId={videoId} title={title} />
  </div>
}
