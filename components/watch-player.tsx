'use client'

import { useEffect, useRef, useState } from 'react'
import { VideoAd, type VideoAdData } from '@/components/video-ad'

export function WatchPlayer({ videoId, initialPosition = 0, isSignedIn, ad }: { videoId: string; initialPosition?: number; isSignedIn: boolean; ad: VideoAdData | null }) {
  const lastSavedPosition = useRef(0)
  const restoredPosition = useRef(false)
  const [secondsToSkip, setSecondsToSkip] = useState(ad ? 5 : 0)
  const [adSkipped, setAdSkipped] = useState(!ad)

  useEffect(() => {
    if (!ad || adSkipped || secondsToSkip <= 0) return
    const timer = window.setTimeout(() => setSecondsToSkip((seconds) => Math.max(0, seconds - 1)), 1000)
    return () => window.clearTimeout(timer)
  }, [ad?.id, adSkipped, secondsToSkip])

  function saveProgress(element: HTMLVideoElement, force = false) {
    const position = Math.floor(element.currentTime)
    if (!Number.isFinite(position) || position < 0 || (!force && position - lastSavedPosition.current < 15)) return
    lastSavedPosition.current = position
    void fetch('/api/account/history', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ videoId, lastPositionSeconds: position }),
      keepalive: true,
    }).catch(() => undefined)
  }

  if (ad && !adSkipped) return <section className="preroll-panel" aria-label="Advertisement before video"><span className="section-kicker">SPONSORED · PRE-ROLL</span><VideoAd ad={ad} /><button className="admin-primary-button preroll-skip" type="button" disabled={secondsToSkip > 0} onClick={() => setAdSkipped(true)}>{secondsToSkip > 0 ? `Skip ad in ${secondsToSkip}s` : 'Skip ad and watch video'}</button></section>

  return <>
    <video
      className="watch-player"
      controls
      preload="metadata"
      src={`/api/videos/${videoId}/stream`}
      onLoadedMetadata={(event) => {
        if (restoredPosition.current) return
        restoredPosition.current = true
        const player = event.currentTarget
        if (initialPosition > 0 && initialPosition < player.duration - 5) {
          player.currentTime = initialPosition
          lastSavedPosition.current = initialPosition
        }
      }}
      onTimeUpdate={(event) => saveProgress(event.currentTarget)}
      onPause={(event) => saveProgress(event.currentTarget, true)}
      onEnded={(event) => saveProgress(event.currentTarget, true)}
    >Your browser does not support video playback.</video>
    <div className="download-actions">
      {isSignedIn ? <a className="download-link" href={`/api/videos/${videoId}/stream?download=1`}>Download video</a> : <a className="download-link" href={`/sign-in?redirectTo=${encodeURIComponent(`/watch/${videoId}`)}`}>Sign in to download</a>}
    </div>
  </>
}
