export function UserAvatar({ imageUrl, name, className = '' }: { imageUrl: string | null | undefined; name: string; className?: string }) {
  const initials = name.trim().slice(0, 1).toUpperCase() || 'V'
  return <span className={`user-avatar ${className}`} aria-hidden="true">
    {imageUrl ? <img src={imageUrl} alt="" loading="lazy" /> : initials}
  </span>
}
