'use client'

const platforms = [
  { id: 'facebook', label: 'Facebook', setting: 'socialFacebookUrl' },
  { id: 'instagram', label: 'Instagram', setting: 'socialInstagramUrl' },
  { id: 'youtube', label: 'YouTube', setting: 'socialYoutubeUrl' },
  { id: 'tiktok', label: 'TikTok', setting: 'socialTiktokUrl' },
  { id: 'x', label: 'X', setting: 'socialXUrl' },
] as const

type SocialLinks = Record<(typeof platforms)[number]['setting'], string>

export function SocialFooter({ siteName, links }: { siteName: string; links: SocialLinks }) {
  const configuredPlatforms = platforms.filter((platform) => links[platform.setting])
  if (!configuredPlatforms.length) return null

  return <nav className="site-social-links" aria-label={`${siteName} social media`}>
    {configuredPlatforms.map((platform) => <a href={links[platform.setting]} key={platform.id} aria-label={`${siteName} on ${platform.label}`} title={platform.label} target="_blank" rel="noopener noreferrer">
      <img src={`https://thesvg.org/icons/${platform.id}/mono.svg`} alt="" aria-hidden="true" />
    </a>)}
  </nav>
}
