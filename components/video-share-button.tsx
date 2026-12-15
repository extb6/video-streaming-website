'use client'

import { useState } from 'react'
import { Check, Copy, Share2 } from 'lucide-react'

type SharePlatform = 'telegram' | 'x' | 'whatsapp'

const platforms: { id: SharePlatform; label: string }[] = [
  { id: 'telegram', label: 'Telegram' },
  { id: 'x', label: 'X' },
  { id: 'whatsapp', label: 'WhatsApp' },
]

export function VideoShareButton({ videoId, title = 'cursory.click — Stories worth watching' }: { videoId?: string; title?: string }) {
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')

  function getUrl() {
    return videoId
      ? new URL(`/watch/${encodeURIComponent(videoId)}`, window.location.origin).toString()
      : window.location.href
  }

  function share(platform: SharePlatform) {
    const url = getUrl()
    const text = `${title} ${url}`
    const shareUrl = platform === 'telegram'
      ? `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}`
      : platform === 'x'
        ? `https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}`
        : `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`

    window.open(shareUrl, '_blank', 'noopener,noreferrer')
    setOpen(false)
  }

  async function copyLink() {
    setError('')
    try {
      await navigator.clipboard.writeText(getUrl())
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setError('Could not copy the link. Try sharing through a platform instead.')
    }
  }

  return <div className="video-share-control">
    <button className="video-action-button" type="button" aria-label="Share video" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
      <Share2 aria-hidden="true" size={16} /><span className="sr-only">Share</span>
    </button>
    {open && <div className="video-share-menu" role="group" aria-label="Share video on social media">
      {platforms.map((platform) => <button className="video-share-option" type="button" key={platform.id} onClick={() => share(platform.id)}>
        <img src={`https://thesvg.org/icons/${platform.id}/mono.svg`} alt="" aria-hidden="true" />{platform.label}
      </button>)}
      <button className="video-share-option" type="button" onClick={() => void copyLink()}>
        {copied ? <Check aria-hidden="true" size={16} /> : <Copy aria-hidden="true" size={16} />}{copied ? 'Copied' : 'Copy link'}
      </button>
      {error && <span className="video-share-error" role="status">{error}</span>}
    </div>}
  </div>
}
