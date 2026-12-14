'use client'

import { useState, type FormEvent } from 'react'
import useSWR from 'swr'
import { Check, Clock3, ExternalLink, ShieldCheck, Sparkles, Wallet } from 'lucide-react'

type SubscriptionResponse = {
  settings: { planName: string; currency: string; priceCents: number; paymentInstructions: string; paymentUrl: string | null; supportEmail: string | null } | null
  subscription: { status: string; currentPeriodEnd: string | null }
  balanceCents: number
  requests: { id: string; amountCents: number; currency: string; paymentReference: string; status: string; reviewNote: string | null; createdAt: string }[]
}
const fetcher = async (url: string): Promise<SubscriptionResponse> => {
  const response = await fetch(url)
  if (!response.ok) throw new Error('Could not load subscription details.')
  return response.json()
}
function formatMoney(cents: number, currency: string) { return new Intl.NumberFormat('en', { style: 'currency', currency }).format(cents / 100) }
function formatDate(value: string) { return new Intl.DateTimeFormat('en', { month: 'long', day: 'numeric', year: 'numeric' }).format(new Date(value)) }

export function AccountSubscription() {
  const { data, error, mutate } = useSWR('/api/account/subscription', fetcher)
  const [paymentReference, setPaymentReference] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [formError, setFormError] = useState('')
  const pending = data?.requests.some((request) => request.status === 'pending')

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage(''); setFormError('')
    try {
      const response = await fetch('/api/account/subscription', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ paymentReference }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not submit payment details.')
      setPaymentReference(''); setMessage('Payment reference submitted. Premium will activate after an administrator verifies the payment.'); await mutate()
    } catch (cause) { setFormError(cause instanceof Error ? cause.message : 'Could not submit payment details.') } finally { setBusy(false) }
  }

  async function purchaseWithWallet() {
    setBusy(true); setMessage(''); setFormError('')
    try {
      const response = await fetch('/api/account/subscription', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ useWallet: true }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not purchase Premium with wallet balance.')
      setMessage('Premium is active for one month.'); await mutate()
    } catch (cause) { setFormError(cause instanceof Error ? cause.message : 'Could not purchase Premium.') } finally { setBusy(false) }
  }

  const settings = data?.settings
  const active = data?.subscription.status === 'active'
  return <div className="admin-page">
    <div className="admin-page-heading"><div><span className="section-kicker">YOUR FRAME</span><h1>Membership</h1><p>Manage Premium and review your payment requests.</p></div></div>
    {error && <p className="admin-alert" role="alert">{error.message}</p>}{message && <p className="admin-success" role="status">{message}</p>}{formError && <p className="admin-alert" role="alert">{formError}</p>}
    <section className="subscription-hero">
      <div className="subscription-hero-top"><span className="account-membership-icon"><Sparkles size={21} /></span><span className={`status-pill${active ? ' published' : ''}`}>{active ? 'Active' : data?.subscription.status === 'expired' ? 'Expired' : 'Free plan'}</span></div>
      <h2>{settings?.planName ?? 'Frame Premium'}</h2>
      <p className="subscription-price">{settings ? formatMoney(settings.priceCents, settings.currency) : '—'} <span>/ month</span></p>
      <ul className="subscription-benefits"><li><Check size={17} /> Ad-free viewing across Frame</li><li><Check size={17} /> Access begins after payment verification</li><li><Check size={17} /> No automatic renewal or charges</li></ul>
      {active && <p className="subscription-renewal"><ShieldCheck size={16} /> Premium access through {data?.subscription.currentPeriodEnd ? formatDate(data.subscription.currentPeriodEnd) : 'your current billing period'}.</p>}
    </section>
    {!active && <section className="admin-panel"><div className="admin-panel-heading"><div><h2>Activate Premium</h2><p>Use your wallet balance for an instant purchase, or submit a payment reference for review.</p></div><Clock3 size={18} /></div>
      <div className="wallet-purchase-panel"><div><span className="section-kicker">WALLET BALANCE</span><strong>{formatMoney(data?.balanceCents ?? 0, settings?.currency ?? 'USD')}</strong></div><button className="admin-primary-button" type="button" disabled={busy || !settings || (data?.balanceCents ?? 0) < settings.priceCents} onClick={() => void purchaseWithWallet()}><Wallet size={16} />{data?.balanceCents && settings && data.balanceCents >= settings.priceCents ? `Buy ${settings.planName}` : 'Add balance to continue'}</button></div>
      {!settings?.paymentInstructions ? <p className="admin-alert">Payment instructions are not available yet. Please check back later{settings?.supportEmail ? ` or contact ${settings.supportEmail}` : ''}.</p> : <>
        <div className="payment-instructions">{settings.paymentInstructions}</div>
        {settings.paymentUrl && <a className="admin-subtle-link payment-external-link" href={settings.paymentUrl} target="_blank" rel="noopener noreferrer">Open payment page <ExternalLink size={15} /></a>}
        {settings.supportEmail && <p className="admin-footnote">Need help? <a href={`mailto:${settings.supportEmail}`}>{settings.supportEmail}</a></p>}
        <form className="creator-form subscription-request-form" onSubmit={submitRequest}><label htmlFor="payment-reference">Payment reference or receipt ID<input id="payment-reference" value={paymentReference} onChange={(event) => setPaymentReference(event.target.value)} maxLength={200} required autoComplete="off" placeholder="Enter the reference from your payment" /><small>We’ll submit this reference for manual review. Don’t include passwords or full card details.</small></label><button className="admin-primary-button" disabled={busy || Boolean(pending)}>{busy ? 'Submitting…' : pending ? 'Payment review pending' : 'Submit for review'}</button></form>
      </>}
    </section>}
    <section className="admin-panel"><div className="admin-panel-heading"><div><h2>Payment requests</h2><p>Every request remains visible with its review outcome.</p></div></div>
      {!data?.requests.length ? <div className="admin-empty"><Clock3 size={22} /><p>No payment requests yet.</p></div> : <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Date</th><th>Amount</th><th>Reference</th><th>Status</th><th>Review note</th></tr></thead><tbody>{data.requests.map((request) => <tr key={request.id}><td>{formatDate(request.createdAt)}</td><td>{formatMoney(request.amountCents, request.currency)}</td><td>{request.paymentReference}</td><td><span className={`status-pill${request.status === 'approved' ? ' published' : ''}`}>{request.status}</span></td><td>{request.reviewNote || '—'}</td></tr>)}</tbody></table></div>}
    </section>
  </div>
}
