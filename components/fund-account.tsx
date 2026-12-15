'use client'

import Link from 'next/link'
import { useEffect, useState, type FormEvent } from 'react'
import useSWR from 'swr'
import { ArrowLeft, ArrowUpRight, Clock3, Wallet } from 'lucide-react'

type FundRequest = { id: string; amountCents: number; currency: string; paymentReference: string; status: 'pending' | 'approved' | 'rejected'; paymentMethod: 'bank' | 'crypto'; paymentStatus: string; invoiceUrl: string | null; payCurrency: string | null; payAmount: number | null; expiresAt: string | null; reviewNote: string | null; createdAt: string }
type FundData = { settings: { currency: string; paymentInstructions: string; paymentUrl: string | null; supportEmail: string | null; bankDepositEnabled: boolean; cryptoDepositEnabled: boolean; cryptoPayCurrency: string }; balanceCents: number; requests: FundRequest[] }
const fetcher = async (url: string): Promise<FundData> => { const response = await fetch(url, { cache: 'no-store' }); if (!response.ok) throw new Error('Could not load wallet funding details.'); return response.json() }
function money(cents: number, currency: string) { return new Intl.NumberFormat('en', { style: 'currency', currency: currency.trim().toUpperCase() }).format(cents / 100) }
function date(value: string) { return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value)) }
function statusLabel(status: string) { return status.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()) }

export function FundAccount() {
  const { data, error, mutate } = useSWR('/api/account/fund', fetcher)
  const [amount, setAmount] = useState('')
  const [reference, setReference] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<'bank' | 'crypto'>('bank')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [formError, setFormError] = useState('')
  const pendingRequest = data?.requests.find((request) => request.status === 'pending')
  const availableMethods = [
    ...(data?.settings.bankDepositEnabled ? [{ id: 'bank' as const, label: 'Bank transfer' }] : []),
    ...(data?.settings.cryptoDepositEnabled ? [{ id: 'crypto' as const, label: `Crypto · ${data.settings.cryptoPayCurrency.toUpperCase()}` }] : []),
  ]

  useEffect(() => {
    if (!availableMethods.some((method) => method.id === paymentMethod) && availableMethods[0]) setPaymentMethod(availableMethods[0].id)
  }, [availableMethods, paymentMethod])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage(''); setFormError('')
    try {
      const response = await fetch('/api/account/fund', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ amountCents: Math.round(Number(amount) * 100), paymentMethod, paymentReference: reference }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not submit your funding request.')
      setAmount(''); setReference('')
      if (paymentMethod === 'crypto' && result.invoiceUrl) {
        setMessage('Your secure invoice is ready. Complete payment in the NOWPayments checkout; your wallet is credited after provider confirmation.')
      } else {
        setMessage('Bank deposit request submitted. Your balance will update after payment verification.')
      }
      await mutate()
    } catch (cause) { setFormError(cause instanceof Error ? cause.message : 'Could not submit your funding request.') } finally { setBusy(false) }
  }

  const currency = data?.settings.currency || 'USD'
  return <div className="admin-page fund-account-page">
    <div className="admin-page-heading"><div><span className="section-kicker">WALLET</span><h1>Fund your account</h1><p>Add funds to your wallet for Premium membership and creator features.</p></div><Link className="admin-subtle-link" href="/account"><ArrowLeft size={15} /> Account overview</Link></div>
    {message && <p className="admin-success" role="status">{message}</p>}{(error || formError) && <p className="admin-alert" role="alert">{formError || error?.message}</p>}
    <section className="admin-panel fund-balance-panel"><div className="account-wallet-balance"><span className="shortcut-icon"><Wallet size={20} /></span><div><span className="section-kicker">CURRENT WALLET BALANCE</span><strong>{money(data?.balanceCents ?? 0, currency)}</strong></div></div><span className="fund-balance-note">Funds are credited only after an administrator or payment provider verifies the deposit.</span></section>
    <section className="admin-panel fund-instructions-panel"><div className="admin-panel-heading"><div><span className="section-kicker">DEPOSIT</span><h2>{pendingRequest ? 'Deposit in progress' : 'Choose how to add funds'}</h2><p>{pendingRequest ? 'Complete or wait for this deposit before creating another.' : 'Select a payment method and the amount to add to your wallet.'}</p></div><ArrowUpRight size={18} /></div>
      {pendingRequest ? <div className="payment-instructions">
        <p><strong>{money(pendingRequest.amountCents, pendingRequest.currency)}</strong> · {pendingRequest.paymentMethod === 'crypto' ? `Crypto · ${pendingRequest.paymentStatus === 'finished' ? 'confirmed' : statusLabel(pendingRequest.paymentStatus)}` : `Bank transfer · ${statusLabel(pendingRequest.status)}`}</p>
        {pendingRequest.paymentMethod === 'crypto' && pendingRequest.invoiceUrl && <><p>Pay with <strong>{pendingRequest.payCurrency?.toUpperCase()}</strong>{pendingRequest.payAmount ? ` · ${pendingRequest.payAmount} ${pendingRequest.payCurrency?.toUpperCase()}` : ''}.</p><a className="admin-subtle-link payment-external-link" href={pendingRequest.invoiceUrl} target="_blank" rel="noopener noreferrer">Open secure NOWPayments invoice <ArrowUpRight size={15} /></a><p className="admin-footnote">Your balance is updated automatically after the provider confirms the completed payment.</p></>}
        {pendingRequest.paymentMethod === 'bank' && <><p>Use the bank details below, then wait for the finance team to verify your transfer.</p>{data?.settings.paymentInstructions && <p>{data.settings.paymentInstructions}</p>}</>}
        {pendingRequest.paymentStatus === 'error' && <p>Please contact support before attempting another payment.</p>}
        {pendingRequest.expiresAt && <p className="admin-footnote">Invoice expires {date(pendingRequest.expiresAt)}.</p>}
      </div> : !data ? <p className="admin-loading">Loading deposit options…</p> : !availableMethods.length ? <p className="admin-alert">Deposits are not available right now. Please contact support{data.settings.supportEmail ? ` at ${data.settings.supportEmail}` : ''}.</p> : <>
        {paymentMethod === 'bank' && data.settings.paymentInstructions && <div className="payment-instructions">{data.settings.paymentInstructions}</div>}
        {paymentMethod === 'bank' && data.settings.paymentUrl && <a className="admin-subtle-link payment-external-link" href={data.settings.paymentUrl} target="_blank" rel="noopener noreferrer">Open payment page <ArrowUpRight size={15} /></a>}
        {paymentMethod === 'bank' && data.settings.supportEmail && <p className="admin-footnote">Need help? <a href={`mailto:${data.settings.supportEmail}`}>{data.settings.supportEmail}</a></p>}
        {paymentMethod === 'crypto' && <p className="admin-footnote">A secure hosted invoice will be generated for {data.settings.cryptoPayCurrency.toUpperCase()}. Your balance is credited only after NOWPayments sends a verified completion notice.</p>}
        <form className="creator-form fund-request-form" onSubmit={submit}>
          <fieldset className="premium-plan-admin-card"><legend>Deposit method</legend><div className="admin-form-grid">{availableMethods.map((method) => <label className="deposit-method-toggle" key={method.id}><span>{method.label}</span><input type="radio" name="deposit-method" value={method.id} checked={paymentMethod === method.id} onChange={() => setPaymentMethod(method.id)} /></label>)}</div></fieldset>
          <label htmlFor="fund-amount">Amount ({currency})<input id="fund-amount" type="number" min="0.01" max="100000" step="0.01" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} required /><small>Deposits from 0.01 to 100,000 {currency}.</small></label>
          {paymentMethod === 'bank' && <label htmlFor="fund-reference">Payment reference<input id="fund-reference" value={reference} onChange={(event) => setReference(event.target.value)} maxLength={200} required autoComplete="off" placeholder="Enter your transfer or receipt reference" /><small>Do not enter passwords or full card details.</small></label>}
          <button className="admin-primary-button" disabled={busy || !data}>{busy ? 'Preparing…' : paymentMethod === 'crypto' ? 'Create secure crypto invoice' : 'Submit bank deposit'}</button>
        </form>
      </>}
    </section>
    <section className="admin-panel"><div className="admin-panel-heading"><div><h2>Funding history</h2><p>Track deposit status and any notes from the finance team.</p></div><Clock3 size={18} /></div>
      {!data?.requests.length ? <div className="admin-empty"><Wallet size={22} /><p>Your funding requests will appear here.</p></div> : <div className="fund-request-list">{data.requests.map((request) => <article className="fund-request-row" key={request.id}><div><strong>{money(request.amountCents, request.currency)}</strong><small>{request.paymentMethod === 'crypto' ? `Crypto · ${request.paymentStatus}` : `Bank · ${request.paymentReference}`} · {date(request.createdAt)}</small>{request.reviewNote && <p>{request.reviewNote}</p>}{request.paymentMethod === 'crypto' && request.invoiceUrl && request.status === 'pending' && <a className="admin-subtle-link" href={request.invoiceUrl} target="_blank" rel="noopener noreferrer">Open invoice <ArrowUpRight size={14} /></a>}</div><span className={`status-pill${request.status === 'approved' ? ' published' : ''}`}>{request.status}</span></article>)}</div>}
    </section>
  </div>
}
