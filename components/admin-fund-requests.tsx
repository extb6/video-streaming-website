'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { Check, Clock3, X } from 'lucide-react'

type RequestRow = { id: string; userId: string; name: string | null; email: string | null; amountCents: number; currency: string; paymentReference: string; paymentMethod: 'bank' | 'crypto'; paymentStatus: string; invoiceUrl: string | null; payCurrency: string | null; payAmount: number | null; status: 'pending' | 'approved' | 'rejected'; reviewNote: string | null; createdAt: string }
const fetcher = async (url: string): Promise<{ requests: RequestRow[] }> => { const response = await fetch(url); if (!response.ok) throw new Error('Could not load wallet funding requests.'); return response.json() }
function money(cents: number, currency: string) { return new Intl.NumberFormat('en', { style: 'currency', currency: currency.trim().toUpperCase() }).format(cents / 100) }

export function AdminFundRequests() {
  const { data, error, mutate } = useSWR('/api/admin/fund-requests', fetcher)
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [busyId, setBusyId] = useState('')
  const [message, setMessage] = useState('')
  const [formError, setFormError] = useState('')

  async function review(row: RequestRow, status: 'approved' | 'rejected') {
    if (status === 'approved' && !window.confirm('Confirm that you independently verified this wallet payment before adding funds?')) return
    setBusyId(row.id); setMessage(''); setFormError('')
    try {
      const response = await fetch('/api/admin/fund-requests', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: row.id, status, reviewNote: notes[row.id] ?? '' }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not review funding request.')
      await mutate(); setMessage(status === 'approved' ? 'Payment verified and funds added to the member wallet.' : 'Funding request declined.')
    } catch (cause) { setFormError(cause instanceof Error ? cause.message : 'Could not review funding request.') } finally { setBusyId('') }
  }

  const requests = data?.requests ?? []
  return <section className="admin-panel admin-fund-requests"><div className="admin-panel-heading"><div><span className="section-kicker">WALLET</span><h2>Funding requests</h2><p>Verify each payment independently before crediting the member wallet.</p></div><span className="admin-count">{requests.filter((row) => row.status === 'pending').length} pending</span></div>
    {message && <p className="admin-success" role="status">{message}</p>}{(error || formError) && <p className="admin-alert" role="alert">{formError || error?.message}</p>}
    {!data ? <p className="admin-loading">Loading funding requests…</p> : !requests.length ? <div className="admin-empty"><Clock3 size={22} /><p>No funding requests to review.</p></div> : <div className="admin-payment-requests">{requests.map((row) => <article className="admin-payment-request" key={row.id}><div className="admin-payment-request-top"><div><strong>{row.name || row.email || 'Member account'}</strong><small>{row.email || row.userId} · {new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(row.createdAt))}</small></div><span className={`status-pill${row.status === 'approved' ? ' published' : ''}`}>{row.status}</span></div><div className="admin-payment-ref"><span>{money(row.amountCents, row.currency)}</span><code>{row.paymentMethod === 'crypto' ? `NOWPayments · ${row.payCurrency?.toUpperCase() ?? 'crypto'}` : row.paymentReference}</code></div>{row.paymentMethod === 'crypto' && <p className="admin-footnote">Provider status: {row.paymentStatus}{row.payAmount ? ` · ${row.payAmount} ${row.payCurrency?.toUpperCase()}` : ''}{row.invoiceUrl && row.status === 'pending' ? <> · <a href={row.invoiceUrl} target="_blank" rel="noopener noreferrer">Open invoice</a></> : null}</p>}{row.status === 'pending' ? <><label className="review-note-label">Review note<input value={notes[row.id] ?? ''} onChange={(event) => setNotes((current) => ({ ...current, [row.id]: event.target.value }))} maxLength={500} placeholder="Optional note for the member" /></label><div className="admin-payment-actions"><button className="admin-secondary-button" disabled={Boolean(busyId)} onClick={() => void review(row, 'rejected')}><X size={15} /> Decline</button>{row.paymentMethod === 'bank' && <button className="admin-primary-button" disabled={Boolean(busyId)} onClick={() => void review(row, 'approved')}><Check size={15} /> Verify & add funds</button>}</div>{row.paymentMethod === 'crypto' && <p className="admin-footnote">Crypto funds are added only after a signed, successful provider notification.</p>}</> : row.reviewNote && <p className="admin-footnote">{row.reviewNote}</p>}</article>)}</div>}
  </section>
}
