'use client'

import { useEffect, useState, type FormEvent } from 'react'
import useSWR from 'swr'
import { Check, CreditCard, X } from 'lucide-react'

type Settings = { planName: string; currency: string; priceCents: number; paymentInstructions: string; paymentUrl: string | null; supportEmail: string | null; updatedAt: string }
type PaymentRequest = { id: string; userId: string; name: string | null; email: string | null; amountCents: number; currency: string; paymentReference: string; status: 'pending' | 'approved' | 'rejected'; reviewNote: string | null; createdAt: string }
type SettingsResponse = { settings: Settings }
type RequestsResponse = { requests: PaymentRequest[] }
const settingsFetcher = async (url: string): Promise<SettingsResponse> => { const response = await fetch(url); if (!response.ok) throw new Error('Could not load payment settings.'); return response.json() }
const requestsFetcher = async (url: string): Promise<RequestsResponse> => { const response = await fetch(url); if (!response.ok) throw new Error('Could not load payment requests.'); return response.json() }
function formatMoney(cents: number, currency: string) { return new Intl.NumberFormat('en', { style: 'currency', currency }).format(cents / 100) }
function formatDate(value: string) { return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value)) }

export function AdminPayments() {
  const { data: settingsData, error: settingsError, mutate: mutateSettings } = useSWR('/api/admin/payment-settings', settingsFetcher)
  const { data: requestsData, error: requestsError, mutate: mutateRequests } = useSWR('/api/admin/payment-requests', requestsFetcher)
  const [planName, setPlanName] = useState('Frame Premium')
  const [currency, setCurrency] = useState('USD')
  const [price, setPrice] = useState('9.99')
  const [instructions, setInstructions] = useState('')
  const [paymentUrl, setPaymentUrl] = useState('')
  const [supportEmail, setSupportEmail] = useState('')
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [formError, setFormError] = useState('')

  useEffect(() => {
    const settings = settingsData?.settings
    if (!settings) return
    setPlanName(settings.planName); setCurrency(settings.currency.trim()); setPrice((settings.priceCents / 100).toFixed(2))
    setInstructions(settings.paymentInstructions); setPaymentUrl(settings.paymentUrl ?? ''); setSupportEmail(settings.supportEmail ?? '')
  }, [settingsData?.settings])

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage(''); setFormError('')
    const priceCents = Math.round(Number(price) * 100)
    try {
      const response = await fetch('/api/admin/payment-settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ planName, currency, priceCents, paymentInstructions: instructions, paymentUrl, supportEmail }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not save payment settings.')
      await mutateSettings(); setMessage('Payment settings saved.')
    } catch (cause) { setFormError(cause instanceof Error ? cause.message : 'Could not save payment settings.') } finally { setBusy(false) }
  }

  async function reviewRequest(id: string, status: 'approved' | 'rejected') {
    if (status === 'approved' && !window.confirm('Confirm that you have independently verified this payment before activating Premium?')) return
    setBusy(true); setMessage(''); setFormError('')
    try {
      const response = await fetch('/api/admin/payment-requests', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, status, reviewNote: notes[id] ?? '' }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not review payment.')
      await Promise.all([mutateRequests(), mutateSettings()]); setMessage(status === 'approved' ? 'Payment verified; Premium is active for one month.' : 'Payment request rejected.')
    } catch (cause) { setFormError(cause instanceof Error ? cause.message : 'Could not review payment.') } finally { setBusy(false) }
  }

  const requests = requestsData?.requests ?? []
  return <div className="admin-page">
    <div className="admin-page-heading"><div><span className="section-kicker">MONETIZATION</span><h1>Payments</h1><p>Configure manual payment instructions and review Premium requests.</p></div></div>
    {message && <p className="admin-success" role="status">{message}</p>}{(settingsError || requestsError || formError) && <p className="admin-alert" role="alert">{formError || settingsError?.message || requestsError?.message}</p>}
    <section className="admin-panel"><div className="admin-panel-heading"><div><h2>Premium plan settings</h2><p>Manual payment only. The member’s plan changes after an admin verifies the reference.</p></div><CreditCard size={18} /></div>
      <form className="creator-form admin-payment-form" onSubmit={saveSettings}>
        <div className="admin-form-grid"><label>Plan name<input value={planName} onChange={(event) => setPlanName(event.target.value)} required maxLength={80} /></label><label>Monthly price<input value={price} onChange={(event) => setPrice(event.target.value)} type="number" min="0.01" max="100000" step="0.01" required /></label></div>
        <div className="admin-form-grid"><label>Currency<input value={currency} onChange={(event) => setCurrency(event.target.value.toUpperCase())} minLength={3} maxLength={3} pattern="[A-Za-z]{3}" autoCapitalize="characters" required /></label><label>Support email<input value={supportEmail} onChange={(event) => setSupportEmail(event.target.value)} type="email" maxLength={254} /></label></div>
        <label>Payment instructions<textarea value={instructions} onChange={(event) => setInstructions(event.target.value)} maxLength={5000} rows={5} placeholder="Add bank transfer, wallet, or other manual payment steps. Never include secret credentials." /></label>
        <label>Payment page URL<input value={paymentUrl} onChange={(event) => setPaymentUrl(event.target.value)} type="url" placeholder="Optional HTTPS payment page" /></label>
        <button className="admin-primary-button" disabled={busy}>Save payment settings</button>
      </form>
    </section>
    <section className="admin-panel"><div className="admin-panel-heading"><div><h2>Payment review</h2><p>Verify each payment outside Frame before approving. Approval grants one month of Premium access.</p></div><span className="admin-count">{requests.filter((request) => request.status === 'pending').length} pending</span></div>
      {!requestsData ? <p className="admin-loading">Loading requests…</p> : !requests.length ? <div className="admin-empty"><CreditCard size={23} /><p>No payment requests to review.</p></div> : <div className="admin-payment-requests">{requests.map((request) => <article className="admin-payment-request" key={request.id}><div className="admin-payment-request-top"><div><strong>{request.name || request.email || 'Frame member'}</strong><small>{request.email || request.userId} · {formatDate(request.createdAt)}</small></div><span className={`status-pill${request.status === 'approved' ? ' published' : ''}`}>{request.status}</span></div><div className="admin-payment-ref"><span>{formatMoney(request.amountCents, request.currency)}</span><code>{request.paymentReference}</code></div>{request.status === 'pending' ? <><label className="review-note-label">Review note<input value={notes[request.id] ?? ''} onChange={(event) => setNotes((previous) => ({ ...previous, [request.id]: event.target.value }))} maxLength={500} placeholder="Optional note for the member" /></label><div className="admin-payment-actions"><button className="admin-secondary-button" disabled={busy} onClick={() => void reviewRequest(request.id, 'rejected')}><X size={15} /> Reject</button><button className="admin-primary-button" disabled={busy} onClick={() => void reviewRequest(request.id, 'approved')}><Check size={15} /> Verify & activate</button></div></> : request.reviewNote && <p className="admin-footnote">{request.reviewNote}</p>}</article>)}</div>}
    </section>
  </div>
}
