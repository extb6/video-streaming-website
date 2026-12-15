'use client'

import { useState, type FormEvent } from 'react'
import useSWR from 'swr'
import { createClient } from '@supabase/supabase-js'
import Link from 'next/link'
import { BadgeCheck, FileCheck2, FileUp, LoaderCircle, ShieldCheck, Wallet } from 'lucide-react'

type CreatorStatus = {
  kyc: { status: string; reviewNote: string | null; updatedAt: string } | null
  publisherRequest: { status: string; reviewNote: string | null; updatedAt: string } | null
  isPublisher: boolean
}
const fetcher = async (url: string): Promise<CreatorStatus> => {
  const response = await fetch(url, { cache: 'no-store' })
  if (!response.ok) throw new Error('Could not load creator access status.')
  return response.json()
}
const fileTypes = ['image/jpeg', 'image/png', 'application/pdf']
const fileTypeLabel: Record<string, string> = { passport: 'Passport', national_id: 'National identity card', drivers_license: "Driver's license", residence_permit: 'Residence permit' }
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!)

export function CreatorAccess() {
  const { data, error, isLoading, mutate } = useSWR('/api/account/creator', fetcher)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [formError, setFormError] = useState('')

  async function submitKyc(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true); setMessage(''); setFormError('')
    const form = event.currentTarget
    const values = new FormData(form)
    const file = values.get('document')
    if (!(file instanceof File) || !file.size || !fileTypes.includes(file.type) || file.size > 10 * 1024 * 1024) {
      setFormError('Choose a JPEG, PNG, or PDF identity document up to 10 MB.')
      setBusy(false)
      return
    }
    const details = { legalName: values.get('legalName'), countryCode: values.get('countryCode'), idType: values.get('idType'), contentType: file.type, fileSize: file.size }
    let uploadedPath = ''
    try {
      const prepareResponse = await fetch('/api/account/creator', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'prepare', ...details }) })
      const prepared = await prepareResponse.json()
      if (!prepareResponse.ok) throw new Error(prepared.error || 'Could not prepare the document upload.')
      uploadedPath = prepared.path
      const { error: uploadError } = await supabase.storage.from(prepared.bucket).uploadToSignedUrl(prepared.path, prepared.token, file, { contentType: file.type, upsert: false })
      if (uploadError) throw new Error('The private document upload did not complete. Please try again.')
      const submitResponse = await fetch('/api/account/creator', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'submit', ...details, path: prepared.path }) })
      const submitted = await submitResponse.json()
      if (!submitResponse.ok) throw new Error(submitted.error || 'Could not submit identity verification.')
      uploadedPath = ''
      form.reset()
      setMessage('Identity verification submitted. Publisher access stays locked until an administrator reviews it.')
      await mutate()
    } catch (cause) {
      if (uploadedPath) void fetch('/api/account/creator', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'discard', path: uploadedPath }) })
      setFormError(cause instanceof Error ? cause.message : 'Could not submit identity verification.')
    } finally { setBusy(false) }
  }

  async function submitPublisherRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true); setMessage(''); setFormError('')
    const values = Object.fromEntries(new FormData(event.currentTarget).entries())
    try {
      const response = await fetch('/api/account/creator', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'publisher-request', ...values }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not submit publisher request.')
      setMessage('Publisher request submitted for administrator review.')
      await mutate()
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'Could not submit publisher request.')
    } finally { setBusy(false) }
  }

  const kycApproved = data?.kyc?.status === 'approved'
  const publisherApproved = Boolean(data?.isPublisher || data?.publisherRequest?.status === 'approved')
  const canSubmitKyc = !data?.kyc || data.kyc.status === 'rejected'
  const creatorSteps = [
    { label: 'Identity review', detail: kycApproved ? 'Approved' : data?.kyc?.status === 'pending' ? 'In review' : data?.kyc?.status === 'rejected' ? 'Update requested' : 'Required', state: kycApproved ? 'complete' : 'current', icon: ShieldCheck },
    { label: 'Publisher access', detail: publisherApproved ? 'Approved' : data?.publisherRequest?.status === 'pending' ? 'In review' : kycApproved ? 'Ready to request' : 'Locked until verified', state: publisherApproved ? 'complete' : kycApproved ? 'current' : 'locked', icon: BadgeCheck },
    { label: 'Publish videos', detail: publisherApproved ? 'Your studio is ready' : 'Available after approval', state: publisherApproved ? 'current' : 'locked', icon: FileUp },
  ]
  return <div className="admin-page creator-access-page">
    <div className="admin-page-heading"><div><span className="section-kicker">CREATOR STUDIO</span><h1>Publisher access</h1><p>Verify your identity first. Once approved, you can request permission to publish videos.</p></div><Link className="admin-primary-link" href="/account/fund"><Wallet size={16} /> Fund account</Link></div>
    <section className="creator-pathway" aria-label="Publisher access progress">{creatorSteps.map(({ label, detail, state, icon: Icon }, index) => <div className={`creator-path-step ${state}`} key={label}><span className="creator-path-icon"><Icon size={18} /></span><div><small>STEP {index + 1}</small><strong>{label}</strong><span>{detail}</span></div></div>)}</section>
    {message && <p className="admin-success" role="status">{message}</p>}{(error || formError) && <p className="admin-alert" role="alert">{formError || error?.message}</p>}
    {isLoading ? <p className="admin-loading">Loading verification status…</p> : <>
      <section className="admin-panel creator-status-panel" aria-labelledby="verification-status-heading">
        <span className="creator-status-icon">{kycApproved ? <BadgeCheck size={22} /> : <ShieldCheck size={22} />}</span>
        <div><span className="section-kicker">IDENTITY REVIEW</span><h2 id="verification-status-heading">{kycApproved ? 'Identity verified' : data?.kyc?.status === 'pending' ? 'Verification in review' : data?.kyc?.status === 'rejected' ? 'Changes requested' : 'Verification required'}</h2><p>{kycApproved ? 'Your verification is approved. You can now request publisher access.' : data?.kyc?.status === 'pending' ? 'An administrator is reviewing your submission. You’ll see the decision here.' : data?.kyc?.status === 'rejected' ? 'Review the note below and submit updated information.' : 'Submit your legal name, country, ID type, and a clear identity document.'}</p>{data?.kyc?.reviewNote && <p className="creator-review-note">Review note: {data.kyc.reviewNote}</p>}</div>
        <span className={`status-pill${kycApproved ? ' published' : ''}`}>{data?.kyc?.status ?? 'not started'}</span>
      </section>
      {canSubmitKyc && <section className="admin-panel creator-form-panel"><div className="admin-panel-heading"><div><h2>Identity details</h2><p>Documents are private, visible only to authorized administrators, and deleted after a decision.</p></div></div><form className="admin-form creator-form" onSubmit={submitKyc}>
        <label>Legal name<input name="legalName" required minLength={2} maxLength={160} autoComplete="name" /></label>
        <label>Country or region <span className="creator-field-hint">2-letter country code</span><input name="countryCode" required minLength={2} maxLength={2} pattern="[A-Za-z]{2}" placeholder="US" autoComplete="country" /></label>
        <label>Document type<select name="idType" defaultValue="" required><option value="" disabled>Select a document</option>{Object.entries(fileTypeLabel).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
        <label>Identity document<input name="document" type="file" required accept="image/jpeg,image/png,application/pdf" /><small>JPEG, PNG, or PDF · up to 10 MB · use a clear, unedited image</small></label>
        <button className="admin-primary-button" disabled={busy}>{busy ? <><LoaderCircle size={16} className="upload-spinner" /> Submitting securely…</> : <><FileUp size={16} /> Submit for verification</>}</button>
      </form></section>}
      {kycApproved && <section className="admin-panel creator-form-panel"><div className="admin-panel-heading"><div><span className="section-kicker">NEXT STEP</span><h2>Request publisher access</h2><p>Tell the team how your creator name and profile should appear.</p></div></div>
        {data?.isPublisher || data?.publisherRequest?.status === 'approved' ? <div className="creator-status-inline"><BadgeCheck size={19} /><div><strong>Publisher access approved</strong><span>Your account can upload videos.</span></div></div> : data?.publisherRequest?.status === 'pending' ? <div className="creator-status-inline"><FileCheck2 size={19} /><div><strong>Request in review</strong><span>An administrator will review your publisher profile.</span></div></div> : <>
          {data?.publisherRequest?.status === 'rejected' && data.publisherRequest.reviewNote && <p className="creator-review-note">Review note: {data.publisherRequest.reviewNote}</p>}
          <form className="admin-form creator-form" onSubmit={submitPublisherRequest}><label>Creator name<input name="displayName" required minLength={2} maxLength={80} defaultValue="" /></label><label>Short bio<textarea name="bio" maxLength={1000} rows={4} placeholder="What do you create?" /></label><button className="admin-primary-button" disabled={busy}>{busy ? <><LoaderCircle size={16} className="upload-spinner" /> Sending request…</> : <>Request publisher access</>}</button></form>
        </>}
      </section>}
    </>}
  </div>
}
