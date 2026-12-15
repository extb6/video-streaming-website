'use client'

import { useEffect, useState, type FormEvent } from 'react'
import useSWR from 'swr'
import { Check, CreditCard, X } from 'lucide-react'
import type { PremiumPlan } from '@/lib/admin-schema'
import { DEFAULT_PREMIUM_PLANS } from '@/lib/premium-plans'

type Settings = { planName: string; currency: string; priceCents: number; plans: PremiumPlan[]; paymentInstructions: string; paymentUrl: string | null; supportEmail: string | null; bankDepositEnabled: boolean; cryptoDepositEnabled: boolean; cryptoPayCurrency: string; updatedAt: string }
type PaymentRequest = { id: string; userId: string; name: string | null; email: string | null; amountCents: number; currency: string; planName: string; billingInterval: 'monthly' | 'yearly'; paymentReference: string; status: 'pending' | 'approved' | 'rejected'; reviewNote: string | null; createdAt: string }
type SettingsResponse = { settings: Settings }
type RequestsResponse = { requests: PaymentRequest[] }
const settingsFetcher = async (url: string): Promise<SettingsResponse> => { const response = await fetch(url); if (!response.ok) throw new Error('Could not load payment settings.'); return response.json() }
const requestsFetcher = async (url: string): Promise<RequestsResponse> => { const response = await fetch(url); if (!response.ok) throw new Error('Could not load payment requests.'); return response.json() }
function formatMoney(cents: number, currency: string) { return new Intl.NumberFormat('en', { style: 'currency', currency }).format(cents / 100) }
function formatDate(value: string) { return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value)) }

export function AdminPayments() {
  const { data: settingsData, error: settingsError, mutate: mutateSettings } = useSWR('/api/admin/payment-settings', settingsFetcher)
  const { data: requestsData, error: requestsError, mutate: mutateRequests } = useSWR('/api/admin/payment-requests', requestsFetcher)
  const [plans, setPlans] = useState<PremiumPlan[]>(DEFAULT_PREMIUM_PLANS)
  const [currency, setCurrency] = useState('USD')
  const [instructions, setInstructions] = useState('')
  const [paymentUrl, setPaymentUrl] = useState('')
  const [supportEmail, setSupportEmail] = useState('')
  const [bankEnabled, setBankEnabled] = useState(true)
  const [cryptoEnabled, setCryptoEnabled] = useState(false)
  const [cryptoCurrency, setCryptoCurrency] = useState('usdttrc20')
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [formError, setFormError] = useState('')

  useEffect(() => {
    const settings = settingsData?.settings
    if (!settings) return
    setPlans(settings.plans); setCurrency(settings.currency.trim()); setInstructions(settings.paymentInstructions); setPaymentUrl(settings.paymentUrl ?? ''); setSupportEmail(settings.supportEmail ?? ''); setBankEnabled(settings.bankDepositEnabled); setCryptoEnabled(settings.cryptoDepositEnabled); setCryptoCurrency(settings.cryptoPayCurrency)
  }, [settingsData?.settings])

  function updatePlan(id: string, key: 'name' | 'monthlyPriceCents' | 'yearlyDiscountCents', value: string) {
    setPlans((current) => current.map((plan) => plan.id !== id ? plan : { ...plan, [key]: key === 'name' ? value : Math.round(Number(value) * 100) }))
  }

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage(''); setFormError('')
    try {
      const response = await fetch('/api/admin/payment-settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ plans, currency, paymentInstructions: instructions, paymentUrl, supportEmail, bankDepositEnabled: bankEnabled, cryptoDepositEnabled: cryptoEnabled, cryptoPayCurrency: cryptoCurrency }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not save payment settings.')
      await mutateSettings(); setMessage('Premium tiers and payment settings saved.')
    } catch (cause) { setFormError(cause instanceof Error ? cause.message : 'Could not save payment settings.') } finally { setBusy(false) }
  }

  async function reviewRequest(id: string, status: 'approved' | 'rejected') {
    if (status === 'approved' && !window.confirm('Confirm that you have independently verified this payment before activating Premium?')) return
    setBusy(true); setMessage(''); setFormError('')
    try {
      const response = await fetch('/api/admin/payment-requests', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, status, reviewNote: notes[id] ?? '' }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not review payment.')
      await Promise.all([mutateRequests(), mutateSettings()]); setMessage(status === 'approved' ? 'Payment verified; Premium is active for the selected billing period.' : 'Payment request rejected.')
    } catch (cause) { setFormError(cause instanceof Error ? cause.message : 'Could not review payment.') } finally { setBusy(false) }
  }

  const requests = requestsData?.requests ?? []
  return <div className="admin-page">
    <div className="admin-page-heading"><div><span className="section-kicker">MONETIZATION</span><h1>Payments</h1><p>Manage four Premium tiers and review member payments.</p></div></div>
    {message && <p className="admin-success" role="status">{message}</p>}{(settingsError || requestsError || formError) && <p className="admin-alert" role="alert">{formError || settingsError?.message || requestsError?.message}</p>}
    <section className="admin-panel"><div className="admin-panel-heading"><div><h2>Premium tier settings</h2><p>Yearly savings are deducted from twelve monthly payments. Each approved request grants its selected billing period.</p></div><CreditCard size={18} /></div>
      <form className="creator-form admin-payment-form" onSubmit={saveSettings}>
        <div className="premium-plan-admin-grid">{plans.map((plan, index) => <fieldset className="premium-plan-admin-card" key={plan.id}><legend>{['First tier', 'Second tier', 'Third tier', 'Fourth tier'][index]}</legend>
          <label htmlFor={`plan-name-${plan.id}`}>Tier name<input id={`plan-name-${plan.id}`} value={plan.name} onChange={(event) => updatePlan(plan.id, 'name', event.target.value)} required maxLength={80} /></label>
          <label htmlFor={`plan-monthly-${plan.id}`}>Monthly price<input id={`plan-monthly-${plan.id}`} type="number" min="0.01" max="100000" step="0.01" value={(plan.monthlyPriceCents / 100).toFixed(2)} onChange={(event) => updatePlan(plan.id, 'monthlyPriceCents', event.target.value)} required /></label>
          <label htmlFor={`plan-discount-${plan.id}`}>Yearly savings<input id={`plan-discount-${plan.id}`} type="number" min="0" max="999999" step="0.01" value={(plan.yearlyDiscountCents / 100).toFixed(2)} onChange={(event) => updatePlan(plan.id, 'yearlyDiscountCents', event.target.value)} required /><small>Displayed as “Save this amount per year.”</small></label>
          <p className="premium-plan-admin-total">Annual total <strong>{formatMoney(plan.monthlyPriceCents * 12 - plan.yearlyDiscountCents, currency || 'USD')}</strong></p>
        </fieldset>)}</div>
        <div className="admin-form-grid"><label>Currency<input value={currency} onChange={(event) => setCurrency(event.target.value.toUpperCase())} minLength={3} maxLength={3} pattern="[A-Za-z]{3}" autoCapitalize="characters" required /></label><label>Support email<input value={supportEmail} onChange={(event) => setSupportEmail(event.target.value)} type="email" maxLength={254} /></label></div>
        <fieldset className="premium-plan-admin-card"><legend>Wallet deposit options</legend><div className="admin-form-grid"><label className="deposit-method-toggle"><span>Bank transfer</span><input type="checkbox" checked={bankEnabled} onChange={(event) => setBankEnabled(event.target.checked)} /></label><label className="deposit-method-toggle"><span>Crypto via NOWPayments</span><input type="checkbox" checked={cryptoEnabled} onChange={(event) => setCryptoEnabled(event.target.checked)} /></label></div>
          {cryptoEnabled && <label>Crypto asset and network code<input value={cryptoCurrency} onChange={(event) => setCryptoCurrency(event.target.value.toLowerCase())} minLength={2} maxLength={32} pattern="[a-zA-Z0-9]{2,32}" required /><small>Use a NOWPayments pay_currency code, for example usdttrc20. The provider creates and hosts the payment invoice.</small></label>}
        </fieldset>
        <label>Bank deposit instructions<textarea value={instructions} onChange={(event) => setInstructions(event.target.value)} maxLength={5000} rows={5} placeholder="Add transfer details and instructions. Never include secret credentials." /></label>
        <label>Payment page URL<input value={paymentUrl} onChange={(event) => setPaymentUrl(event.target.value)} type="url" placeholder="Optional HTTPS payment page" /></label>
        <button className="admin-primary-button" disabled={busy}>Save tier and payment settings</button>
      </form>
    </section>
    <section className="admin-panel"><div className="admin-panel-heading"><div><h2>Payment review</h2><p>Verify each payment outside cursory.click before approving. Approval grants the selected plan and term.</p></div><span className="admin-count">{requests.filter((request) => request.status === 'pending').length} pending</span></div>
      {!requestsData ? <p className="admin-loading">Loading requests…</p> : !requests.length ? <div className="admin-empty"><CreditCard size={23} /><p>No payment requests to review.</p></div> : <div className="admin-payment-requests">{requests.map((request) => <article className="admin-payment-request" key={request.id}><div className="admin-payment-request-top"><div><strong>{request.name || request.email || 'cursory.click member'}</strong><small>{request.email || request.userId} · {formatDate(request.createdAt)}</small></div><span className={`status-pill${request.status === 'approved' ? ' published' : ''}`}>{request.status}</span></div><div className="admin-payment-ref"><span>{formatMoney(request.amountCents, request.currency)}</span><code>{request.paymentReference}</code></div><p className="admin-footnote">{request.planName} · {request.billingInterval === 'yearly' ? 'Annual billing' : 'Monthly billing'}</p>{request.status === 'pending' ? <><label className="review-note-label">Review note<input value={notes[request.id] ?? ''} onChange={(event) => setNotes((previous) => ({ ...previous, [request.id]: event.target.value }))} maxLength={500} placeholder="Optional note for the member" /></label><div className="admin-payment-actions"><button className="admin-secondary-button" disabled={busy} onClick={() => void reviewRequest(request.id, 'rejected')}><X size={15} /> Reject</button><button className="admin-primary-button" disabled={busy} onClick={() => void reviewRequest(request.id, 'approved')}><Check size={15} /> Verify & activate</button></div></> : request.reviewNote && <p className="admin-footnote">{request.reviewNote}</p>}</article>)}</div>}
    </section>
  </div>
}
