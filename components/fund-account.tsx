'use client'

import Link from 'next/link'
import { useState, type FormEvent } from 'react'
import useSWR from 'swr'
import { ArrowLeft, ArrowUpRight, Clock3, Wallet } from 'lucide-react'

type FundRequest = { id: string; amountCents: number; currency: string; paymentReference: string; status: 'pending' | 'approved' | 'rejected'; reviewNote: string | null; createdAt: string }
type FundData = { settings: { currency: string; paymentInstructions: string; paymentUrl: string | null; supportEmail: string | null }; balanceCents: number; requests: FundRequest[] }
const fetcher = async (url: string): Promise<FundData> => { const response = await fetch(url, { cache: 'no-store' }); if (!response.ok) throw new Error('Could not load wallet funding details.'); return response.json() }
function money(cents: number, currency: string) { return new Intl.NumberFormat('en', { style: 'currency', currency }).format(cents / 100) }
function date(value: string) { return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value)) }

export function FundAccount() {
  const { data, error, mutate } = useSWR('/api/account/fund', fetcher)
  const [amount, setAmount] = useState('')
  const [reference, setReference] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [formError, setFormError] = useState('')
  const pending = data?.requests.some((request) => request.status === 'pending')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage(''); setFormError('')
    try {
      const response = await fetch('/api/account/fund', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ amountCents: Math.round(Number(amount) * 100), paymentReference: reference }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not submit your funding request.')
      setAmount(''); setReference(''); setMessage('Funding request submitted. Your balance will update after payment verification.'); await mutate()
    } catch (cause) { setFormError(cause instanceof Error ? cause.message : 'Could not submit your funding request.') } finally { setBusy(false) }
  }

  const currency = data?.settings.currency || 'USD'
  return <div className="admin-page fund-account-page">
    <div className="admin-page-heading"><div><span className="section-kicker">WALLET</span><h1>Fund your account</h1><p>Add funds to your wallet for Premium membership and creator features.</p></div><Link className="admin-subtle-link" href="/account"><ArrowLeft size={15} /> Account overview</Link></div>
    {message && <p className="admin-success" role="status">{message}</p>}{(error || formError) && <p className="admin-alert" role="alert">{formError || error?.message}</p>}
    <section className="admin-panel fund-balance-panel"><div className="account-wallet-balance"><span className="shortcut-icon"><Wallet size={20} /></span><div><span className="section-kicker">CURRENT WALLET BALANCE</span><strong>{money(data?.balanceCents ?? 0, currency)}</strong></div></div><span className="fund-balance-note">Funds are credited only after an administrator confirms payment.</span></section>
    <section className="admin-panel fund-instructions-panel"><div className="admin-panel-heading"><div><span className="section-kicker">PAYMENT DETAILS</span><h2>Send your payment</h2><p>Follow the instructions, then submit the amount and payment reference below.</p></div><ArrowUpRight size={18} /></div>
      {!data?.settings.paymentInstructions ? <p className="admin-alert">Payment instructions are not available yet. Please check back later{data?.settings.supportEmail ? ` or contact ${data.settings.supportEmail}` : ''}.</p> : <><div className="payment-instructions">{data.settings.paymentInstructions}</div>{data.settings.paymentUrl && <a className="admin-subtle-link payment-external-link" href={data.settings.paymentUrl} target="_blank" rel="noopener noreferrer">Open payment page <ArrowUpRight size={15} /></a>}{data.settings.supportEmail && <p className="admin-footnote">Need help? <a href={`mailto:${data.settings.supportEmail}`}>{data.settings.supportEmail}</a></p>}
      <form className="creator-form fund-request-form" onSubmit={submit}>
        <label htmlFor="fund-amount">Amount ({currency})<input id="fund-amount" type="number" min="0.01" max="100000" step="0.01" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} required /><small>Requests from 0.01 to 100,000 {currency}. One request can be reviewed at a time.</small></label>
        <label htmlFor="fund-reference">Payment reference<input id="fund-reference" value={reference} onChange={(event) => setReference(event.target.value)} maxLength={200} required autoComplete="off" placeholder="Enter your transfer or receipt reference" /><small>Do not enter passwords or full card details.</small></label>
        <button className="admin-primary-button" disabled={busy || !data || Boolean(pending)}>{busy ? 'Submitting…' : pending ? 'Funding request pending' : 'Submit funding request'}</button>
      </form></>}
    </section>
    <section className="admin-panel"><div className="admin-panel-heading"><div><h2>Funding history</h2><p>Track review status and any notes from the finance team.</p></div><Clock3 size={18} /></div>
      {!data?.requests.length ? <div className="admin-empty"><Wallet size={22} /><p>Your funding requests will appear here.</p></div> : <div className="fund-request-list">{data.requests.map((request) => <article className="fund-request-row" key={request.id}><div><strong>{money(request.amountCents, request.currency)}</strong><small>{request.paymentReference} · {date(request.createdAt)}</small>{request.reviewNote && <p>{request.reviewNote}</p>}</div><span className={`status-pill${request.status === 'approved' ? ' published' : ''}`}>{request.status}</span></article>)}</div>}
    </section>
  </div>
}
