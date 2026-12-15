'use client'

import Link from 'next/link'
import { useState, type FormEvent } from 'react'
import useSWR from 'swr'
import { Check, Clock3, ExternalLink, ShieldCheck, Sparkles, Wallet } from 'lucide-react'
import type { PremiumPlan } from '@/lib/admin-schema'
import { DEFAULT_PREMIUM_PLANS, getPlanPriceCents } from '@/lib/premium-plans'

type SubscriptionResponse = {
  settings: { planName: string; currency: string; plans: PremiumPlan[]; paymentInstructions: string; paymentUrl: string | null; supportEmail: string | null; bankDepositEnabled: boolean; cryptoDepositEnabled: boolean } | null
  subscription: { status: string; currentPeriodEnd: string | null }
  balanceCents: number
  requests: { id: string; amountCents: number; currency: string; planName: string; billingInterval: 'monthly' | 'yearly'; paymentReference: string; status: string; reviewNote: string | null; createdAt: string }[]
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
  const [planId, setPlanId] = useState('starter')
  const [billingInterval, setBillingInterval] = useState<'monthly' | 'yearly'>('monthly')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [formError, setFormError] = useState('')
  const plans = data?.settings?.plans ?? DEFAULT_PREMIUM_PLANS
  const selectedPlan = plans.find((plan) => plan.id === planId) ?? plans[0]
  const amountCents = getPlanPriceCents(selectedPlan, billingInterval)
  const pending = data?.requests.some((request) => request.status === 'pending')

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage(''); setFormError('')
    try {
      const response = await fetch('/api/account/subscription', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ planId: selectedPlan.id, billingInterval, paymentReference }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not submit payment details.')
      setPaymentReference(''); setMessage('Payment reference submitted. Premium will activate after an administrator verifies the payment.'); await mutate()
    } catch (cause) { setFormError(cause instanceof Error ? cause.message : 'Could not submit payment details.') } finally { setBusy(false) }
  }

  async function purchaseWithWallet() {
    setBusy(true); setMessage(''); setFormError('')
    try {
      const response = await fetch('/api/account/subscription', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ useWallet: true, planId: selectedPlan.id, billingInterval }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not purchase Premium with wallet balance.')
      setMessage(`Premium ${selectedPlan.name} is active for ${billingInterval === 'yearly' ? 'one year' : 'one month'}.`); await mutate()
    } catch (cause) { setFormError(cause instanceof Error ? cause.message : 'Could not purchase Premium.') } finally { setBusy(false) }
  }

  const settings = data?.settings
  const active = data?.subscription.status === 'active'
  return <div className="admin-page">
    <div className="admin-page-heading"><div><span className="section-kicker">YOUR CURSORY ACCOUNT</span><h1>Membership</h1><p>Choose a Premium tier and review your payment requests.</p></div></div>
    {error && <p className="admin-alert" role="alert">{error.message}</p>}{message && <p className="admin-success" role="status">{message}</p>}{formError && <p className="admin-alert" role="alert">{formError}</p>}
    <section className="subscription-hero">
      <div className="subscription-hero-top"><span className="account-membership-icon"><Sparkles size={21} /></span><span className={`status-pill${active ? ' published' : ''}`}>{active ? 'Active' : data?.subscription.status === 'expired' ? 'Expired' : 'Free plan'}</span></div>
      <h2>{active ? 'cursory.click Premium' : 'Choose your membership'}</h2>
      {active ? <>
        <p className="subscription-price">Premium access <span>is active</span></p>
        <ul className="subscription-benefits"><li><Check size={17} /> Ad-free viewing across cursory.click</li><li><Check size={17} /> Access through your billing period</li><li><Check size={17} /> No automatic renewal or charges</li></ul>
        <p className="subscription-renewal"><ShieldCheck size={16} /> Premium access through {data?.subscription.currentPeriodEnd ? formatDate(data.subscription.currentPeriodEnd) : 'your current billing period'}.</p>
      </> : <>
        <p className="subscription-intro">Choose the level that fits. Annual billing includes a clear yearly saving, and every payment is reviewed before access activates.</p>
        <div className="premium-plan-cards" role="group" aria-label="Choose a Premium tier">{plans.map((plan) => <button className={`premium-plan-choice${selectedPlan.id === plan.id ? ' selected' : ''}`} type="button" key={plan.id} aria-pressed={selectedPlan.id === plan.id} onClick={() => setPlanId(plan.id)}>
          <span className="premium-plan-choice-name">{plan.name}</span><strong>{formatMoney(plan.monthlyPriceCents, settings?.currency ?? 'USD')}<small>/mo</small></strong><span className="premium-plan-choice-annual">{formatMoney(plan.monthlyPriceCents * 12 - plan.yearlyDiscountCents, settings?.currency ?? 'USD')} billed yearly</span><span className="premium-plan-choice-saving">Save {formatMoney(plan.yearlyDiscountCents, settings?.currency ?? 'USD')} / year</span>
        </button>)}</div>
        <fieldset className="billing-interval-options"><legend>Billing frequency</legend><label><input type="radio" name="billing-interval" value="monthly" checked={billingInterval === 'monthly'} onChange={() => setBillingInterval('monthly')} /><span>Monthly</span></label><label><input type="radio" name="billing-interval" value="yearly" checked={billingInterval === 'yearly'} onChange={() => setBillingInterval('yearly')} /><span>Yearly · save {formatMoney(selectedPlan.yearlyDiscountCents, settings?.currency ?? 'USD')}</span></label></fieldset>
        <p className="selected-plan-price">{formatMoney(amountCents, settings?.currency ?? 'USD')} <span>/ {billingInterval === 'yearly' ? 'year' : 'month'}</span></p>
        <ul className="subscription-benefits"><li><Check size={17} /> Ad-free viewing across cursory.click</li><li><Check size={17} /> Access begins after payment verification</li><li><Check size={17} /> No automatic renewal or charges</li></ul>
      </>}
    </section>
    {!active && <section className="admin-panel"><div className="admin-panel-heading"><div><h2>Activate Premium</h2><p>Pay from your wallet for instant activation, or submit a payment reference for review.</p></div><Clock3 size={18} /></div>
      <div className="wallet-purchase-panel"><div><span className="section-kicker">WALLET BALANCE</span><strong>{formatMoney(data?.balanceCents ?? 0, settings?.currency ?? 'USD')}</strong></div>{!data || !settings ? <button className="admin-primary-button" type="button" disabled><Wallet size={16} />Loading balance…</button> : data.balanceCents >= amountCents ? <button className="admin-primary-button" type="button" disabled={busy} onClick={() => void purchaseWithWallet()}><Wallet size={16} />Buy {selectedPlan.name}</button> : <Link className="admin-primary-link" href="/account/fund"><Wallet size={16} />Add balance to continue</Link>}</div>
      {!settings?.bankDepositEnabled ? <div className="payment-instructions"><p>Manual bank payments for Premium are disabled. Add funds to your wallet using an enabled deposit method, then activate your plan from your balance.</p><Link className="admin-subtle-link" href="/account/fund">Go to wallet funding <ExternalLink size={15} /></Link></div> : !settings.paymentInstructions ? <p className="admin-alert">Payment instructions are not available yet. Please check back later{settings.supportEmail ? ` or contact ${settings.supportEmail}` : ''}.</p> : <>
        <div className="payment-instructions">{settings.paymentInstructions}</div>
        {settings.paymentUrl && <a className="admin-subtle-link payment-external-link" href={settings.paymentUrl} target="_blank" rel="noopener noreferrer">Open payment page <ExternalLink size={15} /></a>}
        {settings.supportEmail && <p className="admin-footnote">Need help? <a href={`mailto:${settings.supportEmail}`}>{settings.supportEmail}</a></p>}
        <form className="creator-form subscription-request-form" onSubmit={submitRequest}><label htmlFor="payment-reference">Payment reference or receipt ID<input id="payment-reference" value={paymentReference} onChange={(event) => setPaymentReference(event.target.value)} maxLength={200} required autoComplete="off" placeholder="Enter the reference from your payment" /><small>Submitting {selectedPlan.name} · {billingInterval} · {formatMoney(amountCents, settings.currency)} for manual review. Don&apos;t include passwords or full card details.</small></label><button className="admin-primary-button" disabled={busy || Boolean(pending)}>{busy ? 'Submitting…' : pending ? 'Payment review pending' : 'Submit for review'}</button></form>
      </>}
    </section>}
    <section className="admin-panel"><div className="admin-panel-heading"><div><h2>Payment requests</h2><p>Every request remains visible with its selected tier and review outcome.</p></div></div>
      {!data?.requests.length ? <div className="admin-empty"><Clock3 size={22} /><p>No payment requests yet.</p></div> : <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Date</th><th>Plan</th><th>Amount</th><th>Reference</th><th>Status</th><th>Review note</th></tr></thead><tbody>{data.requests.map((request) => <tr key={request.id}><td>{formatDate(request.createdAt)}</td><td>{request.planName} · {request.billingInterval}</td><td>{formatMoney(request.amountCents, request.currency)}</td><td>{request.paymentReference}</td><td><span className={`status-pill${request.status === 'approved' ? ' published' : ''}`}>{request.status}</span></td><td>{request.reviewNote || '—'}</td></tr>)}</tbody></table></div>}
    </section>
  </div>
}
