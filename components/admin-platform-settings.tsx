'use client'

import { useEffect, useState, type FormEvent } from 'react'
import useSWR from 'swr'
import { Building2, Image, Mail, Send, Save } from 'lucide-react'

type SiteSettings = { projectName: string; tagline: string; description: string; logoUrl: string | null; supportEmail: string | null; videosPerRow: number; videosPerPage: number }
type SmtpSettings = { host: string; port: number; secure: boolean; username: string; fromName: string; fromEmail: string; passwordSet: boolean; updatedAt: string } | null
const fetchJson = async (url: string) => { const response = await fetch(url); if (!response.ok) throw new Error('Could not load settings.'); return response.json() }

export function AdminPlatformSettings({ section }: { section: 'site' | 'email' }) {
  const { data: siteData, error: siteError, mutate: mutateSite } = useSWR<{ settings: SiteSettings | null }>(section === 'site' ? '/api/admin/settings/site' : null, fetchJson)
  const { data: smtpData, error: smtpError, mutate: mutateSmtp } = useSWR<{ settings: SmtpSettings }>(section === 'email' ? '/api/admin/settings/email' : null, fetchJson)
  const [site, setSite] = useState<SiteSettings>({ projectName: 'cursory.click', tagline: 'Stories worth watching', description: 'Discover stories, save your watch history, and enjoy ad-free viewing with cursory.click Premium.', logoUrl: null, supportEmail: null, videosPerRow: 2, videosPerPage: 24 })
  const [smtp, setSmtp] = useState({ host: '', port: '587', secure: false, username: '', password: '', fromName: '', fromEmail: '' })
  const [testEmail, setTestEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [formError, setFormError] = useState('')
  const [emailMessage, setEmailMessage] = useState('')

  useEffect(() => { if (siteData?.settings) setSite(siteData.settings) }, [siteData?.settings])
  useEffect(() => { const value = smtpData?.settings; if (value) setSmtp({ host: value.host, port: String(value.port), secure: value.secure, username: value.username, password: '', fromName: value.fromName, fromEmail: value.fromEmail }) }, [smtpData?.settings])

  async function saveSite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage(''); setFormError('')
    try {
      const response = await fetch('/api/admin/settings/site', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(site) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not save site settings.')
      await Promise.all([mutateSite(), fetch('/api/site-settings')]); setMessage('Project details and catalog layout saved.')
    } catch (cause) { setFormError(cause instanceof Error ? cause.message : 'Could not save site settings.') } finally { setBusy(false) }
  }

  async function saveSmtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setEmailMessage(''); setFormError('')
    try {
      const response = await fetch('/api/admin/settings/email', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...smtp, port: Number(smtp.port) }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not save SMTP settings.')
      setSmtp((value) => ({ ...value, password: '' })); await mutateSmtp(); setEmailMessage('SMTP settings saved. Password is encrypted and not shown again.')
    } catch (cause) { setFormError(cause instanceof Error ? cause.message : 'Could not save SMTP settings.') } finally { setBusy(false) }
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
    {(formError || siteError || smtpError) && <p className="admin-alert" role="alert">{formError || siteError?.message || smtpError?.message}</p>}
    {message && <p className="admin-success" role="status">{message}</p>}
    {section === 'site' ? <section className="admin-panel"><div className="admin-panel-heading"><div><h2>Project identity</h2><p>Control the public brand and how many videos appear in the catalog.</p></div><Building2 size={18} /></div>
      <form className="creator-form admin-platform-form" onSubmit={saveSite}>
        <div className="admin-form-grid"><label>Project name<input value={site.projectName} onChange={(event) => setSite({ ...site, projectName: event.target.value })} maxLength={80} required /></label><label>Support email<input type="email" value={site.supportEmail ?? ''} onChange={(event) => setSite({ ...site, supportEmail: event.target.value || null })} maxLength={254} /></label></div>
        <label>Tagline<input value={site.tagline} onChange={(event) => setSite({ ...site, tagline: event.target.value })} maxLength={160} required /></label>
        <label>Project description<textarea value={site.description} onChange={(event) => setSite({ ...site, description: event.target.value })} maxLength={500} rows={3} required /></label>
        <label>Logo URL<input type="url" value={site.logoUrl ?? ''} onChange={(event) => setSite({ ...site, logoUrl: event.target.value || null })} placeholder="Optional HTTPS image URL" /><small>Use a public HTTPS image URL. Leave blank to use the built-in mark.</small></label>
        {site.logoUrl && <div className="site-logo-preview"><Image size={17} /><img src={site.logoUrl} alt="Current project logo preview" /><span>Logo preview</span></div>}
        <div className="admin-form-grid"><label>Videos per row<input type="number" min="1" max="6" value={site.videosPerRow} onChange={(event) => setSite({ ...site, videosPerRow: Number(event.target.value) })} required /></label><label>Videos per page<input type="number" min="4" max="100" value={site.videosPerPage} onChange={(event) => setSite({ ...site, videosPerPage: Number(event.target.value) })} required /></label></div>
        <button className="admin-primary-button" disabled={busy}><Save size={16} />Save project settings</button>
      </form>
    </section> : <section className="admin-panel"><div className="admin-panel-heading"><div><h2>Email delivery</h2><p>SMTP credentials are encrypted at rest and never returned to the browser.</p></div><Mail size={18} /></div>
      <form className="creator-form admin-platform-form" onSubmit={saveSmtp}>
        <div className="admin-form-grid"><label>SMTP host<input value={smtp.host} onChange={(event) => setSmtp({ ...smtp, host: event.target.value })} maxLength={255} required placeholder="smtp.example.com" /></label><label>Port<input type="number" value={smtp.port} onChange={(event) => setSmtp({ ...smtp, port: event.target.value })} min="1" max="65535" required /></label></div>
        <label className="admin-checkbox"><input type="checkbox" checked={smtp.secure} onChange={(event) => setSmtp({ ...smtp, secure: event.target.checked })} /><span><strong>Use implicit TLS</strong><small>Commonly enabled for port 465. For STARTTLS ports, leave unchecked.</small></span></label>
        <div className="admin-form-grid"><label>SMTP username<input value={smtp.username} onChange={(event) => setSmtp({ ...smtp, username: event.target.value })} maxLength={255} autoComplete="username" /></label><label>SMTP password<input type="password" value={smtp.password} onChange={(event) => setSmtp({ ...smtp, password: event.target.value })} maxLength={512} autoComplete="new-password" placeholder={smtpData?.settings?.passwordSet ? 'Saved; leave blank to keep current' : 'Required when username is set'} /></label></div>
        <div className="admin-form-grid"><label>Sender name<input value={smtp.fromName} onChange={(event) => setSmtp({ ...smtp, fromName: event.target.value })} maxLength={120} required /></label><label>Sender email<input type="email" value={smtp.fromEmail} onChange={(event) => setSmtp({ ...smtp, fromEmail: event.target.value })} maxLength={254} required /></label></div>
        <button className="admin-primary-button" disabled={busy}><Save size={16} />Save SMTP settings</button>
      </form>
      <div className="smtp-test-row"><label>Send a test email<input type="email" value={testEmail} onChange={(event) => setTestEmail(event.target.value)} required placeholder="you@example.com" /></label><button className="admin-secondary-button" type="button" disabled={busy || !testEmail} onClick={() => void testSmtp()}><Send size={15} />Test email</button></div>
      {emailMessage && <p className="admin-success" role="status">{emailMessage}</p>}
    </section>}
  </div>
}
