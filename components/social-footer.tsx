'use client'

const platforms = [
  { id: 'telegram', label: 'Telegram' },
  { id: 'x', label: 'X' },
  { id: 'whatsapp', label: 'WhatsApp' },
] as const

export function SocialFooter({ siteName }: { siteName: string }) {
  function share(id: (typeof platforms)[number]['id']) {
    const url = window.location.origin
    const text = `${siteName} — Stories worth watching ${url}`
    const target = id === 'telegram'
      ? `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(`${siteName} — Stories worth watching`)}`
      : id === 'x'
        ? `https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(`${siteName} — Stories worth watching`)}`
        : `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`
    window.open(target, '_blank', 'noopener,noreferrer')
  }

  return <nav className="site-social-links" aria-label={`Share ${siteName}`}>
    {platforms.map((platform) => <button type="button" key={platform.id} aria-label={`Share ${siteName} on ${platform.label}`} title={platform.label} onClick={() => share(platform.id)}>
      <img src={`https://thesvg.org/icons/${platform.id}/mono.svg`} alt="" aria-hidden="true" />
    </button>)}
  </nav>
}
