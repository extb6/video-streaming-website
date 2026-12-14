import { Megaphone } from 'lucide-react'

export type VideoAdData = {
  id: string
  title: string
  body: string
  imageUrl: string | null
  targetUrl: string
  campaignCode: string | null
}

export function VideoAd({ ad }: { ad: VideoAdData | null }) {
  if (!ad) return null
  return <aside className="video-ad" aria-label="Sponsored">
    <div className="video-ad-copy">
      <span className="video-ad-kicker"><Megaphone size={14} /> Sponsored</span>
      <h2>{ad.title}</h2>
      {ad.body && <p>{ad.body}</p>}
      {ad.campaignCode && <span className="video-ad-code">Code: <strong>{ad.campaignCode}</strong></span>}
      <a href={ad.targetUrl} target="_blank" rel="noopener noreferrer" className="video-ad-link">Learn more</a>
    </div>
    {ad.imageUrl && <a className="video-ad-image" href={ad.targetUrl} target="_blank" rel="noopener noreferrer" tabIndex={-1} aria-hidden="true"><img src={ad.imageUrl} alt="" loading="lazy" referrerPolicy="no-referrer" /></a>}
  </aside>
}
