'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, LockKeyhole, X } from 'lucide-react'
import type { PremiumPlan } from '@/lib/admin-schema'
import { getPlanPriceCents } from '@/lib/premium-plans'

export function PremiumVideoGate({ title, watchUrl, signedIn, currency, plans }: { title: string; watchUrl: string; signedIn: boolean; currency: string; plans: PremiumPlan[] }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(true)
  const subscriptionUrl = signedIn ? '/account/subscription' : `/sign-in?mode=signup&redirectTo=${encodeURIComponent(watchUrl)}`
  const formatMoney = (cents: number) => new Intl.NumberFormat('en', { style: 'currency', currency }).format(cents / 100)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return <>
    <a className="back-link" href="/">← Back to discover</a>
    <section className="premium-gate">
      <span className="section-kicker">PREMIUM VIDEO</span>
      <h1>{title}</h1>
      <p>This title is reserved for cursory.click Premium members.</p>
      <button className="admin-primary-link" type="button" onClick={() => setOpen(true)}>View subscription plans <ArrowRight size={16} /></button>
    </section>
    <dialog ref={dialogRef} className="premium-gate-dialog" aria-labelledby="premium-gate-title" onCancel={(event) => { event.preventDefault(); setOpen(false) }} onClose={() => setOpen(false)}>
      <div className="premium-gate-dialog-heading">
        <div><span className="section-kicker"><LockKeyhole size={14} /> PREMIUM ACCESS</span><h2 id="premium-gate-title">Choose your plan</h2><p>Subscribe to watch <strong>{title}</strong>.</p></div>
        <button className="admin-icon-action" type="button" onClick={() => setOpen(false)} aria-label="Close subscription plans"><X size={18} /></button>
      </div>
      <div className="premium-gate-plan-list">{plans.map((plan) => <article className="premium-gate-plan" key={plan.id}>
        <div><strong>{plan.name}</strong><span>{formatMoney(getPlanPriceCents(plan, 'monthly'))} / month</span><small>{formatMoney(getPlanPriceCents(plan, 'yearly'))} billed yearly</small></div>
        <Link className="admin-primary-link" href={subscriptionUrl}>Choose plan <ArrowRight size={15} /></Link>
      </article>)}</div>
      <p className="admin-footnote">No automatic renewal. Your access begins after payment is verified.</p>
    </dialog>
  </>
}
