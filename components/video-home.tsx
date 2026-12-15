'use client'

import { useMemo, useRef, useState, type CSSProperties } from 'react'
import useSWR from 'swr'
import { BadgeCheck, Clapperboard, Compass, Home, Menu, Play, Search, Upload, Video as VideoIcon, X, ChevronDown, UserRound, Sparkles, Bell, LockKeyhole } from 'lucide-react'
import type { Video } from '@/lib/videos'
import type { SiteSettings } from '@/lib/site-settings'
import { SignOutButton } from '@/components/sign-out-button'
import { VideoAd, type VideoAdData } from '@/components/video-ad'
import { VideoActions } from '@/components/video-actions'
import { SocialFooter } from '@/components/social-footer'
import { AnnouncementFeed } from '@/components/announcement-feed'
import { UserAvatar } from '@/components/user-avatar'
import type { Announcement } from '@/lib/announcement-types'

function Brand({ name, logoUrl }: { name: string; logoUrl: string | null }) {
  return <a href="/" className="brand" aria-label={`${name} home`}><img className="brand-logo" src={logoUrl || '/cursory-mark.png'} alt="" /><span>{name}</span></a>
}

function formatViewCount(value: number) {
  return new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(value)
}

function formatPublishedDate(value: string) {
  const days = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 86400000))
  const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
  if (days < 30) return relative.format(-days, 'day')
  if (days < 365) return relative.format(-Math.floor(days / 30), 'month')
  return relative.format(-Math.floor(days / 365), 'year')
}

function VideoCard({ video }: { video: Video }) {
  const previewRef = useRef<HTMLVideoElement>(null)
  const holdTimerRef = useRef<number | null>(null)
  const holdingRef = useRef(false)
  const suppressClickRef = useRef(false)
  const [previewing, setPreviewing] = useState(false)

  async function startPreview() {
    const preview = previewRef.current
    if (!preview) return
    try {
      await preview.play()
      setPreviewing(true)
    } catch {
      setPreviewing(false)
    }
  }

  function stopPreview() {
    const preview = previewRef.current
    if (preview) {
      preview.pause()
      preview.currentTime = 0
    }
    setPreviewing(false)
  }

  function beginHold() {
    holdingRef.current = false
    holdTimerRef.current = window.setTimeout(() => {
      holdingRef.current = true
      void startPreview()
    }, 320)
  }

  function endHold() {
    if (holdTimerRef.current !== null) window.clearTimeout(holdTimerRef.current)
    holdTimerRef.current = null
    if (holdingRef.current) {
      suppressClickRef.current = true
      holdingRef.current = false
      stopPreview()
    }
  }

  return <article className={`video-card${video.isShort ? ' short-video-card' : ''}`}>
    <a href={`/watch/${video.id}`} onClick={(event) => {
      if (!suppressClickRef.current) return
      event.preventDefault()
      suppressClickRef.current = false
    }}>
      <div className={`video-card-art${previewing ? ' is-previewing' : ''}`} onPointerEnter={(event) => { if (event.pointerType === 'mouse') void startPreview() }} onPointerLeave={(event) => { if (event.pointerType === 'mouse') { if (holdTimerRef.current !== null) window.clearTimeout(holdTimerRef.current); holdTimerRef.current = null; stopPreview() } }} onPointerDown={(event) => { if (event.pointerType !== 'mouse') beginHold() }} onPointerUp={endHold} onPointerCancel={() => { endHold(); stopPreview() }}>
        {video.thumbnailUrl && <img className="video-card-thumbnail" src={video.thumbnailUrl} alt="" loading="lazy" />}
        <video ref={previewRef} className={`video-card-preview${video.thumbnailUrl ? '' : ' video-card-fallback'}`} src={`/api/videos/${video.id}/stream#t=0.1`} muted playsInline loop preload="none" tabIndex={-1} aria-hidden="true" />
        {video.premiumOnly && <span className="video-premium-label"><LockKeyhole size={13} /> Premium</span>}
        {video.isShort && <span className="video-short-label">SHORT</span>}
        <span className="video-play"><Play size={22} fill="currentColor" /></span>
      </div>
      <div className="video-card-body">
        <h2>{video.title}</h2>
        <div className="video-card-subline">
          <p className="video-publisher"><span className="video-publisher-identity"><UserAvatar imageUrl={video.publisherAvatarUrl} name={video.publisherName} className="video-publisher-avatar" /><span>{video.publisherName}</span>{video.isVerifiedPublisher && <BadgeCheck size={15} aria-label="Verified publisher" />}</span></p>
          <p className="video-card-metadata">{video.category} · {formatViewCount(video.viewCount)} views · {formatPublishedDate(video.createdAt)}</p>
        </div>
      </div>
    </a>
    <VideoActions videoId={video.id} title={video.title} commentCount={video.commentCount} commentsHref={`/watch/${video.id}#comments`} />
  </article>
}

type CatalogSettings = Pick<SiteSettings, 'projectName' | 'tagline' | 'description' | 'logoUrl' | 'supportEmail' | 'videosPerRow' | 'videosPerPage'>

export function VideoHome({ videos: initialVideos, categories: initialCategories, catalogAvailable: initialCatalogAvailable, ad: initialAd, settings: initialSettings, initialAnnouncements, initialCategory = 'All videos', isAdmin, isAuthenticated, viewerName, viewerEmail, viewerImageUrl, publishedVideoId, shortsOnly = false }: { videos: Video[]; categories: string[]; catalogAvailable: boolean; ad: VideoAdData | null; settings: CatalogSettings; initialAnnouncements: Announcement[]; initialCategory?: string; isAdmin: boolean; isAuthenticated: boolean; viewerName: string; viewerEmail: string; viewerImageUrl: string | null; publishedVideoId?: string; shortsOnly?: boolean }) {
  const { data: notificationData } = useSWR<{ unreadCount: number }>(isAuthenticated ? '/api/account/notifications' : null, async (url: string) => { const response = await fetch(url); if (!response.ok) throw new Error('Could not load notifications.'); return response.json() }, { refreshInterval: 30000 })
  const { data } = useSWR<{ videos: Video[]; categories: string[]; available: boolean; ad: VideoAdData | null; settings: CatalogSettings }>('/api/videos', async (url: string) => {
    const response = await fetch(url)
    if (!response.ok) throw new Error('Catalog unavailable')
    return response.json()
  }, { fallbackData: { videos: initialVideos, categories: initialCategories, available: initialCatalogAvailable, ad: initialAd, settings: initialSettings }, refreshInterval: 15000 })
  const videos = data?.videos ?? initialVideos
  const categories = data?.categories ?? initialCategories
  const settings = data?.settings ?? initialSettings
  const categoryFilters = ['All videos', ...categories]
  const catalogAvailable = data?.available ?? initialCatalogAvailable
  const ad = data ? data.ad : initialAd
  const [category, setCategory] = useState(initialCategory === 'All videos' || initialCategories.includes(initialCategory) ? initialCategory : 'All videos')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [menuOpen, setMenuOpen] = useState(false)
  const publishedVideo = isAdmin && publishedVideoId ? videos.find((video) => video.id === publishedVideoId) : undefined
  const filtered = useMemo(() => videos.filter((video) => (category === 'All videos' || video.category === category) && `${video.title} ${video.description} ${video.publisherName}`.toLowerCase().includes(query.toLowerCase())), [videos, category, query])
  const shortVideos = filtered.filter((video) => video.isShort)
  const regularVideos = filtered.filter((video) => !video.isShort)
  const catalogVideos = shortsOnly ? shortVideos : regularVideos
  const visibleVideos = catalogVideos.slice(0, page * settings.videosPerPage)
  const gridStyle = { '--video-columns': settings.videosPerRow } as CSSProperties

  function chooseCategory(value: string) { setCategory(value); setPage(1); setMenuOpen(false) }

  return <div className="app-shell">
    <header className="topbar">
      <div className="topbar-brand"><Brand name={settings.projectName} logoUrl={settings.logoUrl} /></div>
      <label className="search"><span className="sr-only">Search videos</span><input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1) }} placeholder="Search films, creators, and more" /><span className="search-icon"><Search size={20} /></span></label>
      <div className="topbar-actions">
        {isAuthenticated && <a className="icon-button notification-nav-button" href="/account#notifications" aria-label={`Notifications${notificationData?.unreadCount ? `, ${notificationData.unreadCount} unread` : ''}`} title="Notifications"><Bell size={20} aria-hidden="true" />{Boolean(notificationData?.unreadCount) && <span className="notification-nav-count">{notificationData!.unreadCount > 99 ? '99+' : notificationData!.unreadCount}</span>}</a>}
        <button className="icon-button menu-button" onClick={() => setMenuOpen(!menuOpen)} aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={menuOpen}>{menuOpen ? <X size={22} /> : <Menu size={22} />}</button>
        {isAdmin && <a className="upload-button topbar-create-button" href="/admin/upload" aria-label="Upload a video"><Upload size={18} /><span>Create</span></a>}
        {isAuthenticated ? <details className="profile-menu"><summary className="profile-trigger" aria-label="Open profile menu"><UserAvatar imageUrl={viewerImageUrl} name={viewerName || viewerEmail || 'Viewer'} className="profile-avatar" /><span className="profile-trigger-copy"><strong>{viewerName || 'Your profile'}</strong><small>{isAdmin ? 'Studio account' : 'Member account'}</small></span><ChevronDown size={16} /></summary><div className="profile-dropdown"><div className="profile-dropdown-intro"><strong>{viewerName || 'Member'}</strong><span>{viewerEmail}</span></div><a href="/account"><UserRound size={16} /> Your account</a><a href="/account#notifications"><Bell size={16} /> Notifications</a>{isAdmin && <a href="/admin"><Sparkles size={16} /> Studio dashboard</a>}<SignOutButton className="profile-signout" /></div></details> : null}
      </div>
    </header>
    <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`} aria-label="Main navigation">
      <div className="sidebar-mobile-top"><Brand name={settings.projectName} logoUrl={settings.logoUrl} /><button className="icon-button" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X size={20} /></button></div>
      <nav className="sidebar-section"><a className="side-link active" href="#browse" onClick={() => chooseCategory('All videos')}><Home size={20} fill="currentColor" /> Home</a><a className="side-link" href="#browse" onClick={() => setMenuOpen(false)}><Compass size={20} /> Explore</a><a className="side-link" href="/shorts" onClick={() => setMenuOpen(false)}><Play size={20} /> Shorts</a>{isAuthenticated ? <a className="side-link" href="/account" onClick={() => setMenuOpen(false)}><UserRound size={20} /> Your account</a> : <><a className="side-link" href="/sign-in" onClick={() => setMenuOpen(false)}><UserRound size={20} /> Sign in</a><a className="side-link" href="/register" onClick={() => setMenuOpen(false)}><UserRound size={20} /> Create account</a></>}{isAdmin && <><a className="side-link" href="/admin" onClick={() => setMenuOpen(false)}><Home size={20} /> Admin</a><a className="side-link" href="/admin/upload" onClick={() => setMenuOpen(false)}><Upload size={20} /> Upload</a></>}</nav>
      <div className="sidebar-section"><h2>Explore</h2>{categories.map((item) => <button key={item} className={`side-link category-link${category === item ? ' active' : ''}`} type="button" onClick={() => chooseCategory(item)}><Clapperboard size={19} />{item}</button>)}</div>
      <div className="sidebar-footer">{settings.tagline}<br />© 2026 {settings.projectName}{settings.supportEmail && <><br /><a href={`mailto:${settings.supportEmail}`}>Contact support</a></>}</div>
      <div className="sidebar-social"><SocialFooter siteName={settings.projectName} /></div>
    </aside>
    {menuOpen && <button className="menu-backdrop" onClick={() => setMenuOpen(false)} aria-label="Close menu" />}
    <main className="main-area" id="browse">
      {publishedVideo && <div className="publish-success" role="status"><strong>Published successfully</strong><span>{publishedVideo.title} is now live on {settings.projectName}.</span><a href={`/watch/${publishedVideo.id}`}>Watch video</a></div>}
      <AnnouncementFeed initialAnnouncements={initialAnnouncements} />
      <div className="filters" aria-label="Video categories">{categoryFilters.map((item) => <button key={item} className={category === item ? 'filter active' : 'filter'} onClick={() => chooseCategory(item)} aria-pressed={category === item}>{item === 'All videos' ? 'All' : item}</button>)}</div>
      <section className="browse-section" id="videos" aria-label="Videos">
        <VideoAd ad={ad} />
        {visibleVideos.length ? <div className={`video-grid${shortsOnly ? ' shorts-grid' : ''}`} style={gridStyle}>{visibleVideos.map((video) => <VideoCard key={video.id} video={video} />)}</div> : <div className="empty-state"><div className="empty-icon"><VideoIcon size={32} /></div><h1>{catalogAvailable ? (shortsOnly ? 'No Shorts yet' : (query || category !== 'All videos' ? 'No videos found' : 'Your next favorite video starts here')) : 'The catalog is temporarily unavailable'}</h1><p>{catalogAvailable ? (shortsOnly ? 'Vertical quick stories will show up here as they are published.' : (query || category !== 'All videos' ? 'Try a different search or choose another category.' : 'There are no videos here yet. Check back soon for new stories.')) : 'Please try again later.'}</p>{isAdmin && catalogAvailable && !query && category === 'All videos' && <a className="empty-upload" href="/admin/upload"><Upload size={17} /> Upload a video</a>}</div>}
        {visibleVideos.length < catalogVideos.length && <div className="catalog-more-wrap"><button className="admin-secondary-button" type="button" onClick={() => setPage((value) => value + 1)}>Show more videos</button></div>}
      </section>
    </main>
  </div>
}
