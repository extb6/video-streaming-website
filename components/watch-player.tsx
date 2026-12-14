'use client'

import { useRef } from 'react'

export function WatchPlayer({ videoId, initialPosition = 0 }: { videoId: string; initialPosition?: number }) {
  const lastSavedPosition = useRef(0)
  const restoredPosition = useRef(false)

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

  return <video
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
}
