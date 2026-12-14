'use client'

import { useState, type FormEvent } from 'react'
import useSWR from 'swr'
import { Megaphone, Plus, ExternalLink } from 'lucide-react'

type Ad = { id: string; title: string; body: string; imageUrl: string | null; targetUrl: string; campaignCode: string | null; status: 'draft' | 'active' | 'paused'; startAt: string | null; endAt: string | null; createdAt: string }
type AdsResponse = { ads: Ad[] }
const fetcher = async (url: string): Promise<AdsResponse> => { const response = await fetch(url); if (!response.ok) throw new Error('Could not load ad campaigns.'); return response.json() }
function formatDate(value: string | null) { return value ? new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value)) : 'No limit' }

export function AdminAds() {
  const { data, error, isLoading, mutate } = useSWR('/api/admin/ads', fetcher)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [formError, setFormError] = useState('')
  const [status, setStatus] = useState<'draft' | 'active' | 'paused'>('draft')

  async function createCampaign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage(''); setFormError('')
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    const values = Object.fromEntries(form.entries())
    try {
      const payload = { ...values, startAt: values.startAt ? new Date(String(values.startAt)).toISOString() : null, endAt: values.endAt ? new Date(String(values.endAt)).toISOString() : null, status }
      const response = await fetch('/api/admin/ads', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not create campaign.')
      formElement.reset(); setStatus('draft'); await mutate(); setMessage('Campaign created.')
    } catch (cause) { setFormError(cause instanceof Error ? cause.message : 'Could not create campaign.') } finally { setBusy(false) }
  }

  async function updateStatus(id: string, nextStatus: Ad['status']) {
    setBusy(true); setMessage(''); setFormError('')
    try {
      const response = await fetch('/api/admin/ads', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, status: nextStatus }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not update campaign.')
      await mutate(); setMessage('Campaign updated.')
    } catch (cause) { setFormError(cause instanceof Error ? cause.message : 'Could not update campaign.') } finally { setBusy(false) }
  }

  return <div className="admin-page">
    <div className="admin-page-heading"><div><span className="section-kicker">MONETIZATION</span><h1>Ad campaigns</h1><p>Create safe, scheduled campaigns for free members. Premium accounts never receive ad placements.</p></div></div>
    {message && <p className="admin-success" role="status">{message}</p>}{(error || formError) && <p className="admin-alert" role="alert">{formError || error?.message}</p>}
    <section className="admin-panel"><div className="admin-panel-heading"><div><h2>New campaign</h2><p>Campaign content is plain text. Arbitrary HTML and scripts are not accepted.</p></div><Megaphone size={18} /></div>
      <form className="creator-form admin-ads-form" onSubmit={createCampaign}>
        <label>Campaign title<input name="title" required maxLength={120} placeholder="A clear, short headline" /></label>
        <label>Message<textarea name="body" maxLength={2000} rows={3} placeholder="Optional supporting copy" /></label>
        <div className="admin-form-grid"><label>Destination URL<input name="targetUrl" type="url" required placeholder="https://example.com" /></label><label>Campaign code<input name="campaignCode" maxLength={40} placeholder="Optional code shown to viewers" /></label></div>
        <label>Image URL<input name="imageUrl" type="url" placeholder="Optional image hosted at an HTTPS URL; links must use HTTPS" /></label>
        <div className="admin-form-grid"><label>Starts at<input name="startAt" type="datetime-local" /></label><label>Ends at<input name="endAt" type="datetime-local" /></label></div>
        <label>Initial status<select value={status} onChange={(event) => setStatus(event.target.value as typeof status)}><option value="draft">Draft</option><option value="active">Active</option><option value="paused">Paused</option></select></label>
        <button className="admin-primary-button" disabled={busy}><Plus size={16} />Create campaign</button>
      </form>
    </section>
    <section className="admin-panel"><div className="admin-panel-heading"><div><h2>Campaign library</h2><p>Only active campaigns within their date window are served.</p></div><span className="admin-count">{data?.ads.length ?? 0} campaigns</span></div>
      {isLoading ? <p className="admin-loading">Loading campaigns…</p> : !data?.ads.length ? <div className="admin-empty"><Megaphone size={23} /><p>No campaigns yet. Create one to reach free members.</p></div> : <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Campaign</th><th>Code</th><th>Schedule</th><th>Status</th><th>Destination</th></tr></thead><tbody>{data.ads.map((ad) => <tr key={ad.id}><td><strong>{ad.title}</strong><small className="admin-table-subline">{ad.body || 'No supporting copy'}</small></td><td>{ad.campaignCode || '—'}</td><td>{formatDate(ad.startAt)} – {formatDate(ad.endAt)}</td><td><select className="status-select" aria-label={`Status for ${ad.title}`} value={ad.status} disabled={busy} onChange={(event) => void updateStatus(ad.id, event.target.value as Ad['status'])}><option value="draft">Draft</option><option value="active">Active</option><option value="paused">Paused</option></select></td><td><a href={ad.targetUrl} target="_blank" rel="noopener noreferrer" className="admin-subtle-link">Open <ExternalLink size={13} /></a></td></tr>)}</tbody></table></div>}
    </section>
  </div>
}
