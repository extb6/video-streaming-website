'use client'

import { useMemo, useState } from 'react'
import useSWR from 'swr'
import { Clapperboard, Compass, Home, Menu, Play, Search, Upload, Video as VideoIcon, X } from 'lucide-react'
import type { Video } from '@/lib/videos'
import { SignOutButton } from '@/components/sign-out-button'
import { VideoAd, type VideoAdData } from '@/components/video-ad'

function Brand() {
  return <a href="/" className="brand" aria-label="Frame home"><span className="brand-mark"><Play size={16} fill="currentColor" /></span><span>Frame</span></a>
}

export function VideoHome({ videos: initialVideos, categories: initialCategories, catalogAvailable: initialCatalogAvailable, ad: initialAd, isAdmin, isAuthenticated }: { videos: Video[]; categories: string[]; catalogAvailable: boolean; ad: VideoAdData | null; isAdmin: boolean; isAuthenticated: boolean }) {
  const { data } = useSWR<{ videos: Video[]; categories: string[]; available: boolean; ad: VideoAdData | null }>('/api/videos', async (url: string) => {
    const response = await fetch(url)
    if (!response.ok) throw new Error('Catalog unavailable')
    return response.json()
  }, { fallbackData: { videos: initialVideos, categories: initialCategories, available: initialCatalogAvailable, ad: initialAd }, refreshInterval: 15000 })
  const videos = data?.videos ?? initialVideos
  const categories = data?.categories ?? initialCategories
  const categoryFilters = ['All videos', ...categories]
  const catalogAvailable = data?.available ?? initialCatalogAvailable
  const ad = data ? data.ad : initialAd
  const [category, setCategory] = useState('All videos')
  const [query, setQuery] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const filtered = useMemo(() => videos.filter((video) => (category === 'All videos' || video.category === category) && `${video.title} ${video.description}`.toLowerCase().includes(query.toLowerCase())), [videos, category, query])

  return <div className="app-shell">
    <header className="topbar">
      <div className="topbar-brand"><button className="icon-button menu-button" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle navigation"><Menu size={22} /></button><Brand /></div>
      <label className="search"><span className="sr-only">Search videos</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search" /><span className="search-icon"><Search size={20} /></span></label>
      {isAdmin ? <a className="upload-button" href="/admin/upload"><Upload size={19} /><span>Create</span></a> : isAuthenticated ? <SignOutButton className="upload-button" /> : <a className="upload-button" href="/sign-in?mode=signup"><Upload size={19} /><span>Sign up</span></a>}
    </header>
    <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`} aria-label="Main navigation">
      <div className="sidebar-mobile-top"><Brand /><button className="icon-button" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X size={20} /></button></div>
      <nav className="sidebar-section"><a className="side-link active" href="#browse" onClick={() => { setCategory('All videos'); setMenuOpen(false) }}><Home size={20} fill="currentColor" /> Home</a><a className="side-link" href="#browse" onClick={() => setMenuOpen(false)}><Compass size={20} /> Explore</a>{isAuthenticated && <a className="side-link" href="/account"><Home size={20} /> Your account</a>}{isAdmin && <><a className="side-link" href="/admin"><Home size={20} /> Admin</a><a className="side-link" href="/admin/upload"><Upload size={20} /> Upload</a></>}</nav>
      <div className="sidebar-section"><h2>Explore</h2>{categories.map((item) => <a key={item} className="side-link category-link" href="#browse" onClick={() => { setCategory(item); setMenuOpen(false) }}><Clapperboard size={19} />{item}</a>)}</div>
      <div className="sidebar-footer">Discover stories worth watching.<br />© 2026 Frame</div>
    </aside>
    {menuOpen && <button className="menu-backdrop" onClick={() => setMenuOpen(false)} aria-label="Close menu" />}
    <main className="main-area" id="browse">
      <div className="filters" aria-label="Video categories">{categoryFilters.map((item) => <button key={item} className={category === item ? 'filter active' : 'filter'} onClick={() => setCategory(item)} aria-pressed={category === item}>{item === 'All videos' ? 'All' : item}</button>)}</div>
      <section className="browse-section" aria-label="Videos">
        <VideoAd ad={ad} />
        {filtered.length ? <div className="video-grid">{filtered.map((video) => <article className="video-card" key={video.id}><a href={`/watch/${video.id}`}><div className="video-card-art"><video src={`/api/videos/${video.id}/stream#t=0.1`} preload="metadata" muted playsInline tabIndex={-1} aria-hidden="true" /><span className="video-play"><Play size={22} fill="currentColor" /></span></div><div className="video-card-body"><span className="video-avatar" aria-hidden="true"><Play size={14} fill="currentColor" /></span><div><h2>{video.title}</h2><p>{video.category}</p><p>{new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(video.createdAt))}</p></div></div></a></article>)}</div> : <div className="empty-state"><div className="empty-icon"><VideoIcon size={32} /></div><h1>{catalogAvailable ? (query || category !== 'All videos' ? 'No videos found' : 'Your next favorite video starts here') : 'The catalog is temporarily unavailable'}</h1><p>{catalogAvailable ? (query || category !== 'All videos' ? 'Try a different search or choose another category.' : 'There are no videos here yet. Check back soon for new stories.') : 'Please try again later.'}</p>{isAdmin && catalogAvailable && !query && category === 'All videos' && <a className="empty-upload" href="/admin/upload"><Upload size={17} /> Upload a video</a>}</div>}
      </section>
    </main>
  </div>
}
