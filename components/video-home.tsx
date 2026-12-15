'use client'

import { useMemo, useState, type CSSProperties } from 'react'
import useSWR from 'swr'
import { BadgeCheck, Clapperboard, Compass, Home, Menu, Play, Search, Upload, Video as VideoIcon, X, ChevronDown, UserRound, Sparkles, Bell, LockKeyhole } from 'lucide-react'
import type { Video } from '@/lib/videos'
import type { SiteSettings } from '@/lib/site-settings'
import { SignOutButton } from '@/components/sign-out-button'
import { VideoAd, type VideoAdData } from '@/components/video-ad'
import { VideoActions } from '@/components/video-actions'
import { SocialFooter } from '@/components/social-footer'

function Brand({ name, logoUrl }: { name: string; logoUrl: string | null }) {
  return <a href="/" className="brand" aria-label={`${name} home`}>{logoUrl ? <img className="brand-logo" src={logoUrl} alt="" /> : <span className="brand-mark"><Play size={16} fill="currentColor" /></span>}<span>{name}</span></a>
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
  return <article className={`video-card${video.isShort ? ' short-video-card' : ''}`}>
    <a href={`/watch/${video.id}`}>
      <div className="video-card-art">
        {video.thumbnailUrl ? <img src={video.thumbnailUrl} alt="" loading="lazy" /> : <video src={`/api/videos/${video.id}/stream#t=0.1`} preload="metadata" muted playsInline tabIndex={-1} aria-hidden="true" />}
        {video.premiumOnly && <span className="video-premium-label"><LockKeyhole size={13} /> Premium</span>}
        {video.isShort && <span className="video-short-label">SHORT</span>}
        <span className="video-play"><Play size={22} fill="currentColor" /></span>
      </div>
      <div className="video-card-body">
        <span className="video-avatar" aria-hidden="true"><Play size={14} fill="currentColor" /></span>
        <div>
          <h2>{video.title}</h2>
          <p className="video-publisher">{video.publisherName}{video.isVerifiedPublisher && <BadgeCheck size={15} aria-label="Verified publisher" />}</p>
          <p>{video.category} · {formatViewCount(video.viewCount)} views · {formatPublishedDate(video.createdAt)}</p>
        </div>
      </div>
    </a>
    <VideoActions videoId={video.id} title={video.title} commentCount={video.commentCount} commentsHref={`/watch/${video.id}#comments`} />
  </article>
}

type CatalogSettings = Pick<SiteSettings, 'projectName' | 'tagline' | 'description' | 'logoUrl' | 'supportEmail' | 'videosPerRow' | 'videosPerPage'>

export function VideoHome({ videos: initialVideos, categories: initialCategories, catalogAvailable: initialCatalogAvailable, ad: initialAd, settings: initialSettings, initialCategory = 'All videos', isAdmin, isAuthenticated, viewerName, viewerEmail, publishedVideoId }: { videos: Video[]; categories: string[]; catalogAvailable: boolean; ad: VideoAdData | null; settings: CatalogSettings; initialCategory?: string; isAdmin: boolean; isAuthenticated: boolean; viewerName: string; viewerEmail: string; publishedVideoId?: string }) {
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
  const visibleVideos = regularVideos.slice(0, page * settings.videosPerPage)
  const gridStyle = { '--video-columns': settings.videosPerRow } as CSSProperties

  function chooseCategory(value: string) { setCategory(value); setPage(1); setMenuOpen(false) }

  return <div className="app-shell">
    <header className="topbar">
      <div className="topbar-brand"><Brand name={settings.projectName} logoUrl={settings.logoUrl} /></div>
      <label className="search"><span className="sr-only">Search videos</span><input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1) }} placeholder="Search films, creators, and more" /><span className="search-icon"><Search size={20} /></span></label>
      <div className="topbar-actions">
        <button className="icon-button menu-button" onClick={() => setMenuOpen(!menuOpen)} aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={menuOpen}>{menuOpen ? <X size={22} /> : <Menu size={22} />}</button>
        {isAdmin && <a className="upload-button topbar-create-button" href="/admin/upload" aria-label="Upload a video"><Upload size={18} /><span>Create</span></a>}
        {isAuthenticated ? <details className="profile-menu"><summary className="profile-trigger" aria-label="Open profile menu"><span className="profile-avatar">{(viewerName || viewerEmail || 'V').slice(0, 1).toUpperCase()}</span><span className="profile-trigger-copy"><strong>{viewerName || 'Your profile'}</strong><small>{isAdmin ? 'Studio account' : 'Member account'}</small></span><ChevronDown size={16} /></summary><div className="profile-dropdown"><div className="profile-dropdown-intro"><strong>{viewerName || 'Member'}</strong><span>{viewerEmail}</span></div><a href="/account"><UserRound size={16} /> Your account</a><a href="/account#notifications"><Bell size={16} /> Notifications</a>{isAdmin && <a href="/admin"><Sparkles size={16} /> Studio dashboard</a>}<SignOutButton className="profile-signout" /></div></details> : null}
      </div>
    </header>
    <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`} aria-label="Main navigation">
      <div className="sidebar-mobile-top"><Brand name={settings.projectName} logoUrl={settings.logoUrl} /><button className="icon-button" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X size={20} /></button></div>
      <nav className="sidebar-section"><a className="side-link active" href="#browse" onClick={() => chooseCategory('All videos')}><Home size={20} fill="currentColor" /> Home</a><a className="side-link" href="#browse" onClick={() => setMenuOpen(false)}><Compass size={20} /> Explore</a>{isAuthenticated ? <a className="side-link" href="/account" onClick={() => setMenuOpen(false)}><UserRound size={20} /> Your account</a> : <><a className="side-link" href="/sign-in?mode=signup" onClick={() => setMenuOpen(false)}><UserRound size={20} /> Join {settings.projectName}</a><a className="side-link" href="/sign-in" onClick={() => setMenuOpen(false)}><UserRound size={20} /> Sign in</a></>}{isAdmin && <><a className="side-link" href="/admin" onClick={() => setMenuOpen(false)}><Home size={20} /> Admin</a><a className="side-link" href="/admin/upload" onClick={() => setMenuOpen(false)}><Upload size={20} /> Upload</a></>}</nav>
      <div className="sidebar-section"><h2>Explore</h2>{categories.map((item) => <button key={item} className={`side-link category-link${category === item ? ' active' : ''}`} type="button" onClick={() => chooseCategory(item)}><Clapperboard size={19} />{item}</button>)}</div>
      <div className="sidebar-footer">{settings.tagline}<br />© 2026 {settings.projectName}{settings.supportEmail && <><br /><a href={`mailto:${settings.supportEmail}`}>Contact support</a></>}</div>
    </aside>
    {menuOpen && <button className="menu-backdrop" onClick={() => setMenuOpen(false)} aria-label="Close menu" />}
    <main className="main-area" id="browse">
      {publishedVideo && <div className="publish-success" role="status"><strong>Published successfully</strong><span>{publishedVideo.title} is now live on {settings.projectName}.</span><a href={`/watch/${publishedVideo.id}`}>Watch video</a></div>}
      <section className="shorts-section" aria-labelledby="shorts-heading">
        <div className="browse-heading"><div><span className="section-kicker">QUICK STORIES</span><h2 id="shorts-heading">Shorts</h2></div><span className="browse-count">{shortVideos.length} {shortVideos.length === 1 ? 'short' : 'shorts'}</span></div>
        {shortVideos.length ? <div className="shorts-grid">{shortVideos.slice(0, 8).map((video) => <VideoCard key={video.id} video={video} />)}</div> : <p className="shorts-empty">Vertical quick stories will show up here as they are published.</p>}
      </section>
      <div className="browse-heading"><div><span className="section-kicker">CURATED FOR YOUR NEXT WATCH</span><h2>Stories worth watching</h2></div><span className="browse-count">{regularVideos.length} {regularVideos.length === 1 ? 'film' : 'films'}</span></div>
      <div className="filters" aria-label="Video categories">{categoryFilters.map((item) => <button key={item} className={category === item ? 'filter active' : 'filter'} onClick={() => chooseCategory(item)} aria-pressed={category === item}>{item === 'All videos' ? 'All' : item}</button>)}</div>
      <section className="browse-section" id="videos" aria-label="Videos">
        <VideoAd ad={ad} />
        {visibleVideos.length ? <div className="video-grid" style={gridStyle}>{visibleVideos.map((video) => <VideoCard key={video.id} video={video} />)}</div> : <div className="empty-state"><div className="empty-icon"><VideoIcon size={32} /></div><h1>{catalogAvailable ? (query || category !== 'All videos' ? 'No videos found' : 'Your next favorite video starts here') : 'The catalog is temporarily unavailable'}</h1><p>{catalogAvailable ? (query || category !== 'All videos' ? 'Try a different search or choose another category.' : 'There are no videos here yet. Check back soon for new stories.') : 'Please try again later.'}</p>{isAdmin && catalogAvailable && !query && category === 'All videos' && <a className="empty-upload" href="/admin/upload"><Upload size={17} /> Upload a video</a>}</div>}
        {visibleVideos.length < filtered.length && <div className="catalog-more-wrap"><button className="admin-secondary-button" type="button" onClick={() => setPage((value) => value + 1)}>Show more videos</button></div>}
      </section>
    </main>
    <footer className="site-footer"><div><strong>{settings.projectName}</strong><span>Stories worth watching. Share one you love.</span></div><SocialFooter siteName={settings.projectName} /></footer>
  </div>
}
