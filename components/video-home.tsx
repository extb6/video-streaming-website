'use client'

import { useMemo, useState } from 'react'
import { ArrowDown, ArrowRight, Compass, Film, Home, Menu, Play, Search, Sparkles, Upload, Video as VideoIcon, X } from 'lucide-react'
import type { Video } from '@/lib/videos'

const categories = ['All videos', 'Film', 'Travel', 'Music', 'Art & design', 'Stories']

function Brand() {
  return <a href="/" className="brand" aria-label="Frame home"><span className="brand-mark"><Play size={15} fill="currentColor" /></span><span>frame<span className="brand-dot">.</span></span></a>
}

export function VideoHome({ videos, catalogAvailable }: { videos: Video[]; catalogAvailable: boolean }) {
  const [category, setCategory] = useState('All videos')
  const [query, setQuery] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const filtered = useMemo(() => videos.filter((video) => (category === 'All videos' || video.category === category) && `${video.title} ${video.description}`.toLowerCase().includes(query.toLowerCase())), [videos, category, query])

  return <div className="app-shell">
    <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
      <div className="sidebar-top"><Brand /><button className="mobile-close icon-button" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X size={20} /></button></div>
      <div className="sidebar-section"><span className="sidebar-label">YOUR SPACE</span><a className="side-link active" href="#discover" onClick={() => setMenuOpen(false)}><Home size={19} /> Discover</a><a className="side-link" href="#browse" onClick={() => setMenuOpen(false)}><Compass size={19} /> Browse videos</a><a className="side-link" href="/upload" onClick={() => setMenuOpen(false)}><Upload size={19} /> Upload a video</a></div>
      <div className="sidebar-section"><span className="sidebar-label">EXPLORE</span>{categories.slice(1).map((item) => <a key={item} className="side-link category-link" href="#browse" onClick={() => { setCategory(item); setMenuOpen(false) }}><span className="category-bullet" />{item}</a>)}</div>
      <div className="sidebar-bottom"><span className="small-star"><Sparkles size={19} /></span><strong>Made for the curious.</strong><p>A little more watching, a lot more discovering.</p></div>
      <div className="sidebar-footer">© 2026 Frame Studio</div>
    </aside>
    {menuOpen && <button className="menu-backdrop" onClick={() => setMenuOpen(false)} aria-label="Close menu" />}
    <div className="main-area" id="discover">
      <header className="topbar"><button className="menu-button icon-button" onClick={() => setMenuOpen(true)} aria-label="Open menu"><Menu size={22} /></button><div className="mobile-brand"><Brand /></div><div className="topbar-title">Discover <span>/</span> <span>For you</span></div><label className="search"><Search size={18} /><span className="sr-only">Search videos</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search videos..." /></label><a className="upload-button" href="/upload" aria-label="Upload video"><Upload size={16} /><span>Upload video</span></a></header>
      <main className="content">
        <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-dot" /> A LITTLE SOMETHING FOR YOU</div><h1>Find your next <em>favorite.</em></h1><p>Good stories are better when they&apos;re shared.</p></div><span className="heading-note">YOUR DAILY DOSE OF<br />SOMETHING DIFFERENT <ArrowDown size={15} /></span></div>
        <section className="hero" aria-label="Discover independent stories"><div className="hero-image" /><div className="hero-content"><span className="hero-tag"><Sparkles size={14} /> A SPACE FOR STORIES</span><div><p className="hero-kicker">WATCH SOMETHING WONDERFUL</p><h2>See the world<br /><em>differently.</em></h2><p className="hero-description">A home for the moments, ideas, and perspectives worth pressing play on.</p><a href="#browse" className="hero-button">Explore videos <ArrowRight size={17} /></a></div></div><span className="hero-caption">A DIFFERENT POINT OF VIEW&nbsp; / &nbsp;FRAME</span></section>
        <section className="browse-section" id="browse"><div className="section-heading"><div><span className="section-kicker">THE GOOD STUFF</span><h2>Discover videos <span>✳</span></h2><p>Find something that moves you.</p></div><span className="catalog-label">CURATED FOR CURIOSITY <ArrowRight size={17} /></span></div>
          <div className="filters" aria-label="Video categories">{categories.map((item) => <button key={item} className={category === item ? 'filter active' : 'filter'} onClick={() => setCategory(item)} aria-pressed={category === item}>{item}</button>)}</div>
          {filtered.length ? <div className="video-grid">{filtered.map((video) => <article className="video-card" key={video.id}><a href={`/watch/${video.id}`}><div className="video-card-art"><Film size={28} /></div><div className="video-card-body"><span>{video.category}</span><h3>{video.title}</h3><p>{video.description}</p></div></a></article>)}</div> : <div className="empty-state"><div className="empty-icon"><VideoIcon size={24} /></div><div><h3>{catalogAvailable ? (query || category !== 'All videos' ? 'No videos found' : 'The story starts here') : 'The catalog is temporarily unavailable'}</h3><p>{catalogAvailable ? (query || category !== 'All videos' ? 'Try another search or explore a different category.' : 'Your video library is empty for now. When videos are published, they will appear right here.') : 'Please try again later.'}</p></div></div>}
        </section>
        <section className="creator-banner" id="upload"><div className="creator-icon"><Upload size={23} /></div><div><span className="section-kicker">FOR THE STORYTELLERS</span><h2>Have a story to share?</h2><p>Upload your video and share it with the Frame community.</p></div><a className="creator-status" href="/upload">UPLOAD A VIDEO <ArrowRight size={17} /></a></section>
        <footer className="content-footer"><span>Made for watching, made for sharing.</span><span>FRAME © 2026</span></footer>
      </main>
    </div>
  </div>
}
