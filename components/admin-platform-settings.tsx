'use client'

import { useEffect, useState, type FormEvent } from 'react'
import useSWR from 'swr'
import { Building2, Image, Mail, Send, Save } from 'lucide-react'

type SiteSettings = { projectName: string; tagline: string; description: string; logoUrl: string | null; supportEmail: string | null; videosPerRow: number; videosPerPage: number; socialFacebookUrl: string; socialInstagramUrl: string; socialYoutubeUrl: string; socialTiktokUrl: string; socialXUrl: string }
type EmailSettings = { provider: string; configured: boolean; sender: string | null }
const fetchJson = async (url: string) => { const response = await fetch(url); if (!response.ok) throw new Error('Could not load settings.'); return response.json() }

export function AdminPlatformSettings({ section }: { section: 'site' | 'email' }) {
  const { data: siteData, error: siteError, mutate: mutateSite } = useSWR<{ settings: SiteSettings | null }>(section === 'site' ? '/api/admin/settings/site' : null, fetchJson)
  const { data: emailData, error: emailError } = useSWR<{ settings: EmailSettings }>(section === 'email' ? '/api/admin/settings/email' : null, fetchJson)
  const [site, setSite] = useState<SiteSettings>({ projectName: 'cursory.click', tagline: 'Stories worth watching', description: 'Discover stories, save your watch history, and enjoy ad-free viewing with cursory.click Premium.', logoUrl: null, supportEmail: null, videosPerRow: 2, videosPerPage: 24, socialFacebookUrl: '', socialInstagramUrl: '', socialYoutubeUrl: '', socialTiktokUrl: '', socialXUrl: '' })
  const [testEmail, setTestEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [formError, setFormError] = useState('')
  const [emailMessage, setEmailMessage] = useState('')

  useEffect(() => { if (siteData?.settings) setSite(siteData.settings) }, [siteData?.settings])

  async function saveSite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage(''); setFormError('')
    try {
      const response = await fetch('/api/admin/settings/site', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(site) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not save site settings.')
      await Promise.all([mutateSite(), fetch('/api/site-settings')]); setMessage('Project details and catalog layout saved.')
    } catch (cause) { setFormError(cause instanceof Error ? cause.message : 'Could not save site settings.') } finally { setBusy(false) }
  }

  async function testSmtp() {
    setBusy(true); setEmailMessage(''); setFormError('')
    try {
      const response = await fetch('/api/admin/settings/email/test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ to: testEmail }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not send a test email.')
      setEmailMessage(`Test email sent to ${testEmail}.`)
    } catch (cause) { setFormError(cause instanceof Error ? cause.message : 'Could not send test email.') } finally { setBusy(false) }
  }

  return <div className="platform-settings-stack">
    {(formError || siteError || emailError) && <p className="admin-alert" role="alert">{formError || siteError?.message || emailError?.message}</p>}
    {message && <p className="admin-success" role="status">{message}</p>}
    {section === 'site' ? <section className="admin-panel"><div className="admin-panel-heading"><div><h2>Project identity</h2><p>Control the public brand and how many videos appear in the catalog.</p></div><Building2 size={18} /></div>
      <form className="creator-form admin-platform-form" onSubmit={saveSite}>
        <div className="admin-form-grid"><label>Project name<input value={site.projectName} onChange={(event) => setSite({ ...site, projectName: event.target.value })} maxLength={80} required /></label><label>Support email<input type="email" value={site.supportEmail ?? ''} onChange={(event) => setSite({ ...site, supportEmail: event.target.value || null })} maxLength={254} /></label></div>
        <label>Tagline<input value={site.tagline} onChange={(event) => setSite({ ...site, tagline: event.target.value })} maxLength={160} required /></label>
        <label>Project description<textarea value={site.description} onChange={(event) => setSite({ ...site, description: event.target.value })} maxLength={500} rows={3} required /></label>
        <label>Logo URL<input type="url" value={site.logoUrl ?? ''} onChange={(event) => setSite({ ...site, logoUrl: event.target.value || null })} placeholder="Optional HTTPS image URL" /><small>Use a public HTTPS image URL. Leave blank to use the built-in mark.</small></label>
        {site.logoUrl && <div className="site-logo-preview"><Image size={17} /><img src={site.logoUrl} alt="Current project logo preview" /><span>Logo preview</span></div>}
        <div className="admin-form-grid"><label>Videos per row<input type="number" min="1" max="6" value={site.videosPerRow} onChange={(event) => setSite({ ...site, videosPerRow: Number(event.target.value) })} required /></label><label>Videos per page<input type="number" min="4" max="100" value={site.videosPerPage} onChange={(event) => setSite({ ...site, videosPerPage: Number(event.target.value) })} required /></label></div>
        <fieldset className="admin-social-fields"><legend>Social media links</legend><p>Add the public profile URLs to show their icons in the site navigation.</p><div className="admin-form-grid"><label>Facebook<input type="url" value={site.socialFacebookUrl} onChange={(event) => setSite({ ...site, socialFacebookUrl: event.target.value })} placeholder="https://facebook.com/yourpage" /></label><label>Instagram<input type="url" value={site.socialInstagramUrl} onChange={(event) => setSite({ ...site, socialInstagramUrl: event.target.value })} placeholder="https://instagram.com/yourprofile" /></label><label>YouTube<input type="url" value={site.socialYoutubeUrl} onChange={(event) => setSite({ ...site, socialYoutubeUrl: event.target.value })} placeholder="https://youtube.com/@yourchannel" /></label><label>TikTok<input type="url" value={site.socialTiktokUrl} onChange={(event) => setSite({ ...site, socialTiktokUrl: event.target.value })} placeholder="https://tiktok.com/@yourprofile" /></label><label>X<input type="url" value={site.socialXUrl} onChange={(event) => setSite({ ...site, socialXUrl: event.target.value })} placeholder="https://x.com/yourprofile" /></label></div><small>Only HTTPS links are accepted. Leave a field blank to hide that platform.</small></fieldset>
        <button className="admin-primary-button" disabled={busy}><Save size={16} />Save project settings</button>
      </form>
    </section> : <section className="admin-panel"><div className="admin-panel-heading"><div><h2>Resend delivery</h2><p>Registration verification codes and platform email are sent through the connected Resend integration.</p></div><Mail size={18} /></div>
      <div className="creator-form admin-platform-form">
        <p role="status" className={emailData?.settings.configured ? 'admin-success' : 'admin-alert'}>{emailData?.settings.configured ? `Resend is connected. Sender: ${emailData.settings.sender}.` : 'Resend sender configuration is incomplete. Check the project integration and verified sender domain.'}</p>
        <div className="smtp-test-row"><label htmlFor="resend-test-email">Send a test email<input id="resend-test-email" type="email" value={testEmail} onChange={(event) => setTestEmail(event.target.value)} required placeholder="you@example.com" /></label><button className="admin-secondary-button" type="button" disabled={busy || !testEmail || !emailData?.settings.configured} onClick={() => void testSmtp()}><Send size={15} />Test email</button></div>
        {emailMessage && <p className="admin-success" role="status">{emailMessage}</p>}
      </div>
    </section>}
  </div>
}
