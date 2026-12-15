'use client'

import { useEffect, useState, type FormEvent } from 'react'
import useSWR from 'swr'
import { Globe2, Image, Save, Share2 } from 'lucide-react'

type SeoSettings = {
  seoTitle: string
  seoDescription: string
  seoKeywords: string
  seoSocialTitle: string
  seoSocialDescription: string
  seoImageUrl: string
  canonicalUrl: string
}

const initialSettings: SeoSettings = {
  seoTitle: 'cursory.click — Stories worth watching',
  seoDescription: 'Discover remarkable stories, follow independent creators, and stream the videos worth your time on cursory.click.',
  seoKeywords: 'video streaming, independent creators, stories, watch videos, short films',
  seoSocialTitle: 'Stories worth watching | cursory.click',
  seoSocialDescription: 'A home for remarkable videos and the creators who make them. Discover your next story on cursory.click.',
  seoImageUrl: '/seo-banner.png',
  canonicalUrl: '',
}

async function fetchSeoSettings(url: string): Promise<{ settings: SeoSettings }> {
  const response = await fetch(url)
  if (!response.ok) throw new Error('Could not load SEO settings.')
  return response.json()
}

export function AdminSeoSettings() {
  const { data, error, mutate } = useSWR<{ settings: SeoSettings }>('/api/admin/settings/seo', fetchSeoSettings)
  const [settings, setSettings] = useState(initialSettings)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [formError, setFormError] = useState('')

  useEffect(() => {
    if (data?.settings) setSettings(data.settings)
  }, [data?.settings])

  const previewDomain = settings.canonicalUrl || 'cursory.click'
  const previewImage = settings.seoImageUrl || '/seo-banner.png'

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setNotice('')
    setFormError('')
    try {
      const response = await fetch('/api/admin/settings/seo', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not save SEO settings.')
      await mutate()
      setNotice('SEO and social sharing settings saved.')
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'Could not save SEO settings.')
    } finally {
      setBusy(false)
    }
  }

  return <section className="admin-panel seo-settings-panel" aria-labelledby="seo-settings-title">
    <div className="admin-panel-heading">
      <div>
        <span className="section-kicker">SEARCH & SHARING</span>
        <h2 id="seo-settings-title">SEO and social preview</h2>
        <p>Set the homepage headline, search snippet, keywords, canonical URL, and share card.</p>
      </div>
      <Globe2 aria-hidden="true" size={19} />
    </div>

    {(error || formError) && <p className="admin-alert" role="alert">{formError || error?.message}</p>}
    {notice && <p className="admin-success" role="status">{notice}</p>}

    <div className="seo-settings-layout">
      <form className="creator-form admin-platform-form seo-editor-form" onSubmit={saveSettings}>
        <div className="admin-form-grid">
          <label htmlFor="seo-title">SEO headline <span className="seo-counter">{settings.seoTitle.length}/70</span>
            <input id="seo-title" value={settings.seoTitle} onChange={(event) => setSettings({ ...settings, seoTitle: event.target.value })} maxLength={70} required />
            <small>Clear, specific headlines usually display best in search results.</small>
          </label>
          <label htmlFor="canonical-url">Canonical site URL
            <input id="canonical-url" type="url" value={settings.canonicalUrl} onChange={(event) => setSettings({ ...settings, canonicalUrl: event.target.value })} placeholder="https://your-domain.com" />
            <small>Optional. Use your production HTTPS domain only.</small>
          </label>
        </div>
        <label htmlFor="seo-description">SEO subtitle / description <span className="seo-counter">{settings.seoDescription.length}/300</span>
          <textarea id="seo-description" value={settings.seoDescription} onChange={(event) => setSettings({ ...settings, seoDescription: event.target.value })} maxLength={300} rows={3} required />
          <small>Summarize what visitors can discover on your site.</small>
        </label>
        <label htmlFor="seo-keywords">Settings keywords
          <textarea id="seo-keywords" value={settings.seoKeywords} onChange={(event) => setSettings({ ...settings, seoKeywords: event.target.value })} maxLength={1200} rows={2} placeholder="video streaming, independent creators, stories" />
          <small>Separate phrases with commas. Search engines may ignore the keywords meta tag.</small>
        </label>
        <div className="seo-editor-divider"><Share2 aria-hidden="true" size={16} /><span>Social share card</span></div>
        <label htmlFor="social-title">Social headline <span className="seo-counter">{settings.seoSocialTitle.length}/70</span>
          <input id="social-title" value={settings.seoSocialTitle} onChange={(event) => setSettings({ ...settings, seoSocialTitle: event.target.value })} maxLength={70} required />
        </label>
        <label htmlFor="social-description">Social subtitle <span className="seo-counter">{settings.seoSocialDescription.length}/300</span>
          <textarea id="social-description" value={settings.seoSocialDescription} onChange={(event) => setSettings({ ...settings, seoSocialDescription: event.target.value })} maxLength={300} rows={3} required />
        </label>
        <label htmlFor="seo-image">Share banner image URL
          <input id="seo-image" type="text" value={settings.seoImageUrl} onChange={(event) => setSettings({ ...settings, seoImageUrl: event.target.value })} placeholder="/seo-banner.png or https://your-domain.com/banner.png" />
          <small>Recommended: 1200 × 630 px. A cinematic starter banner is included at /seo-banner.png.</small>
        </label>
        <button className="admin-primary-button" disabled={busy || !data}>{busy ? 'Saving…' : <><Save size={16} />Save SEO settings</>}</button>
      </form>

      <aside className="seo-preview-column" aria-label="Live social share preview">
        <div className="seo-preview-heading"><div><span className="section-kicker">LIVE PREVIEW</span><h3>Social share card</h3></div><span className="seo-preview-badge">Open Graph</span></div>
        <article className="seo-social-card">
          <div className="seo-social-image-wrap">
            <img src={previewImage} alt="Preview of the social share banner" />
            <span className="seo-social-image-label"><Image aria-hidden="true" size={13} /> 1200 × 630</span>
          </div>
          <div className="seo-social-copy">
            <span className="seo-social-domain">{previewDomain}</span>
            <h4>{settings.seoSocialTitle || 'Your social headline'}</h4>
            <p>{settings.seoSocialDescription || 'Your social subtitle will appear here.'}</p>
          </div>
        </article>
        <div className="seo-search-preview">
          <div className="seo-preview-heading"><div><span className="section-kicker">SEARCH RESULT</span><h3>Google-style snippet</h3></div></div>
          <span className="seo-search-url">{previewDomain}</span>
          <h4>{settings.seoTitle || 'Your SEO headline'}</h4>
          <p>{settings.seoDescription || 'Your description will appear in this search preview.'}</p>
        </div>
      </aside>
    </div>
  </section>
}
