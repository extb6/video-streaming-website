'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { BadgeCheck, ExternalLink, FileCheck2, FileSearch, LoaderCircle, ShieldCheck, UserRoundCheck } from 'lucide-react'

type KycItem = { id: string; userId: string; legalName: string; countryCode: string; idType: string; status: string; reviewNote: string | null; createdAt: string; userName: string | null; email: string | null }
type PublisherItem = { id: string; userId: string; displayName: string; bio: string; status: string; reviewNote: string | null; createdAt: string; userName: string | null; email: string | null; kycStatus: string | null }
type CreatorReviewData = { kyc: KycItem[]; publisherRequests: PublisherItem[] }
const fetcher = async (url: string): Promise<CreatorReviewData> => { const response = await fetch(url, { cache: 'no-store' }); if (!response.ok) throw new Error('Could not load creator requests.'); return response.json() }
const idLabels: Record<string, string> = { passport: 'Passport', national_id: 'National identity card', drivers_license: "Driver's license", residence_permit: 'Residence permit' }
const dateLabel = (value: string) => new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))

export function AdminCreators() {
  const { data, error, isLoading, mutate } = useSWR('/api/admin/creator-requests', fetcher)
  const [tab, setTab] = useState<'kyc' | 'publisher'>('kyc')
  const [filter, setFilter] = useState<'pending' | 'all'>('pending')
  const [busyKey, setBusyKey] = useState('')
  const [note, setNote] = useState('')
  const [message, setMessage] = useState('')
  const [formError, setFormError] = useState('')
  const [documentUrl, setDocumentUrl] = useState('')
  const [documentBusy, setDocumentBusy] = useState('')
  const kycItems = data?.kyc.filter((item) => filter === 'all' || item.status === 'pending') ?? []
  const publisherItems = data?.publisherRequests.filter((item) => filter === 'all' || item.status === 'pending') ?? []

  async function openDocument(item: KycItem) {
    setDocumentBusy(item.id); setDocumentUrl(''); setFormError('')
    try {
      const response = await fetch(`/api/admin/creator-requests?documentId=${encodeURIComponent(item.id)}`, { cache: 'no-store' })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not open identity document.')
      setDocumentUrl(result.url)
    } catch (cause) { setFormError(cause instanceof Error ? cause.message : 'Could not open identity document.') } finally { setDocumentBusy('') }
  }

  async function decide(type: 'kyc' | 'publisher', id: string, decision: 'approved' | 'rejected') {
    const key = `${type}:${id}`
    setBusyKey(key); setMessage(''); setFormError(''); setDocumentUrl('')
    try {
      const response = await fetch('/api/admin/creator-requests', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type, id, decision, note }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not save the review decision.')
      setNote('')
      setMessage(type === 'kyc' ? `Identity verification ${decision}. The uploaded document was deleted.` : `Publisher request ${decision}.`)
      await mutate()
    } catch (cause) { setFormError(cause instanceof Error ? cause.message : 'Could not save the review decision.') } finally { setBusyKey('') }
  }

  return <div className="admin-page creator-review-page">
    <div className="admin-page-heading"><div><span className="section-kicker">TRUST & SAFETY</span><h1>Creator approvals</h1><p>Review identity submissions and publisher applications in order.</p></div></div>
    {message && <p className="admin-success" role="status">{message}</p>}{(error || formError) && <p className="admin-alert" role="alert">{formError || error?.message}</p>}
    <div className="creator-review-toolbar"><div className="creator-review-tabs" role="tablist" aria-label="Approval queue"><button type="button" role="tab" aria-selected={tab === 'kyc'} className={tab === 'kyc' ? 'active' : ''} onClick={() => { setTab('kyc'); setDocumentUrl('') }}><ShieldCheck size={16} />Identity <span>{data?.kyc.filter((item) => item.status === 'pending').length ?? 0}</span></button><button type="button" role="tab" aria-selected={tab === 'publisher'} className={tab === 'publisher' ? 'active' : ''} onClick={() => setTab('publisher')}><UserRoundCheck size={16} />Publisher <span>{data?.publisherRequests.filter((item) => item.status === 'pending').length ?? 0}</span></button></div><label className="creator-review-filter">Show<select value={filter} onChange={(event) => setFilter(event.target.value as 'pending' | 'all')}><option value="pending">Pending</option><option value="all">All requests</option></select></label></div>
    {isLoading ? <p className="admin-loading">Loading review queue…</p> : tab === 'kyc' ? <section className="creator-review-list" aria-label="Identity verification requests" role="tabpanel">{kycItems.length ? kycItems.map((item) => <article className="admin-panel creator-review-card" key={item.id}><div className="creator-review-card-heading"><div><span className="section-kicker">IDENTITY VERIFICATION</span><h2>{item.legalName}</h2><p>{item.userName || 'Member'} · {item.email || item.userId}</p></div><span className={`status-pill${item.status === 'approved' ? ' published' : ''}`}>{item.status}</span></div><dl className="creator-review-facts"><div><dt>Country</dt><dd>{item.countryCode}</dd></div><div><dt>Document</dt><dd>{idLabels[item.idType] || item.idType}</dd></div><div><dt>Submitted</dt><dd>{dateLabel(item.createdAt)}</dd></div></dl>{item.status === 'pending' ? <><div className="creator-document-action"><button className="admin-secondary-button" type="button" disabled={documentBusy === item.id} onClick={() => void openDocument(item)}>{documentBusy === item.id ? <LoaderCircle size={15} className="upload-spinner" /> : <FileSearch size={15} />} Review identity document</button>{documentUrl && <a className="admin-subtle-link" href={documentUrl} target="_blank" rel="noreferrer">Open private document <ExternalLink size={14} /></a>}</div><label className="creator-review-note-field">Review note <textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} rows={2} placeholder="Optional note for the member" /></label><div className="creator-review-actions"><button className="admin-secondary-button" disabled={busyKey === `kyc:${item.id}`} onClick={() => void decide('kyc', item.id, 'rejected')}>Request changes</button><button className="admin-primary-button" disabled={busyKey === `kyc:${item.id}`} onClick={() => void decide('kyc', item.id, 'approved')}>{busyKey === `kyc:${item.id}` ? <LoaderCircle size={15} className="upload-spinner" /> : <BadgeCheck size={15} />} Approve identity</button></div></> : item.reviewNote && <p className="creator-review-note">Review note: {item.reviewNote}</p>}</article>) : <div className="admin-panel admin-empty"><ShieldCheck size={24} /><p>{filter === 'pending' ? 'No identity submissions are waiting for review.' : 'No identity submissions yet.'}</p></div>}</section> : <section className="creator-review-list" aria-label="Publisher access requests" role="tabpanel">{publisherItems.length ? publisherItems.map((item) => <article className="admin-panel creator-review-card" key={item.id}><div className="creator-review-card-heading"><div><span className="section-kicker">PUBLISHER APPLICATION</span><h2>{item.displayName}</h2><p>{item.userName || 'Member'} · {item.email || item.userId}</p></div><span className={`status-pill${item.status === 'approved' ? ' published' : ''}`}>{item.status}</span></div><p className="creator-review-bio">{item.bio || 'No bio provided.'}</p><dl className="creator-review-facts"><div><dt>Identity</dt><dd>{item.kycStatus || 'not submitted'}</dd></div><div><dt>Submitted</dt><dd>{dateLabel(item.createdAt)}</dd></div></dl>{item.status === 'pending' ? <><label className="creator-review-note-field">Review note <textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} rows={2} placeholder="Optional note for the member" /></label><div className="creator-review-actions"><button className="admin-secondary-button" disabled={busyKey === `publisher:${item.id}`} onClick={() => void decide('publisher', item.id, 'rejected')}>Decline request</button><button className="admin-primary-button" disabled={busyKey === `publisher:${item.id}` || item.kycStatus !== 'approved'} onClick={() => void decide('publisher', item.id, 'approved')}><UserRoundCheck size={15} /> Approve publisher</button></div>{item.kycStatus !== 'approved' && <p className="creator-review-note">Identity verification must be approved before publisher access can be granted.</p>}</> : item.reviewNote && <p className="creator-review-note">Review note: {item.reviewNote}</p>}</article>) : <div className="admin-panel admin-empty"><FileCheck2 size={24} /><p>{filter === 'pending' ? 'No publisher requests are waiting for review.' : 'No publisher requests yet.'}</p></div>}</section>}
  </div>
}
