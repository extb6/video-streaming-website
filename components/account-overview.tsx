'use client'

import Link from 'next/link'
import useSWR from 'swr'
import { ArrowRight, Clock3, CreditCard, Play, ShieldCheck, Sparkles, Wallet } from 'lucide-react'
import { AccountNotifications } from '@/components/account-notifications'

type Overview = {
  user: { id: string; name: string; email: string }
  subscription: { status: string; currentPeriodEnd: string | null }
  kycStatus: string | null
  balanceCents: number
  currency: string
  recentHistory: { videoId: string; title: string; category: string; lastPositionSeconds: number; watchedAt: string }[]
}

const fetcher = async (url: string): Promise<Overview> => {
  const response = await fetch(url)
  if (!response.ok) throw new Error('Could not load your account overview.')
  return response.json()
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value))
}

function formatPosition(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

export function AccountOverview() {
  const { data, error, isLoading } = useSWR('/api/account/overview', fetcher)
  const premium = data?.subscription.status === 'active'
  return <div className="admin-page">
    <div className="admin-page-heading"><div><span className="section-kicker">YOUR CURSORY ACCOUNT</span><h1>Welcome{data?.user.name ? `, ${data.user.name.split(' ')[0]}` : ' back'}</h1><p>Your viewing activity and membership, all in one place.</p></div><Link className="admin-primary-link" href="/">Browse videos <ArrowRight size={16} /></Link></div>
    {error && <p className="admin-alert" role="alert">{error.message}</p>}
    {data && data.kycStatus !== 'approved' && <section className="account-kyc-reminder" aria-labelledby="account-kyc-heading"><span className="account-kyc-icon"><ShieldCheck size={20} /></span><div><span className="section-kicker">IDENTITY CHECK</span><h2 id="account-kyc-heading">{data.kycStatus === 'pending' ? 'Verification is in review' : data.kycStatus === 'rejected' ? 'Verification needs an update' : 'Verify your identity'}</h2><p>{data.kycStatus === 'pending' ? 'Your verification reminder will stay here until your identity review is approved.' : data.kycStatus === 'rejected' ? 'Review the feedback and resubmit your details to unlock publisher access.' : 'Complete identity verification to request publisher access. This reminder stays pinned until approved.'}</p></div><Link className="admin-primary-link" href="/account/creator">{data.kycStatus === 'pending' ? 'View status' : data.kycStatus === 'rejected' ? 'Update verification' : 'Verify now'} <ArrowRight size={15} /></Link></section>}
    <section className="account-membership-panel">
      <span className="account-membership-icon"><Sparkles size={21} /></span>
      <div className="account-membership-copy"><span className="section-kicker">MEMBERSHIP</span><h2>{isLoading ? 'Checking your plan…' : premium ? 'cursory.click Premium is active' : 'You’re on the free plan'}</h2><p>{premium ? `Ad-free viewing${data?.subscription.currentPeriodEnd ? ` through ${formatDate(data.subscription.currentPeriodEnd)}` : ''}.` : 'Upgrade to Premium for an uninterrupted, ad-free experience.'}</p></div>
      <Link className="admin-primary-link" href="/account/subscription">{premium ? 'Manage plan' : 'Explore Premium'} <ArrowRight size={16} /></Link>
    </section>
    <section className="admin-panel account-wallet-panel"><div className="account-wallet-balance"><span className="shortcut-icon"><Wallet size={18} /></span><div><span className="section-kicker">AVAILABLE BALANCE</span><strong>{new Intl.NumberFormat('en', { style: 'currency', currency: data?.currency ?? 'USD' }).format((data?.balanceCents ?? 0) / 100)}</strong></div></div><Link className="admin-subtle-link" href="/account/subscription">Use balance for Premium <ArrowRight size={15} /></Link></section>
    <AccountNotifications />
    <section className="admin-panel">
      <div className="admin-panel-heading"><div><h2>Pick up where you left off</h2><p>Your latest watched titles are saved to this account.</p></div><Link className="admin-subtle-link" href="/account/history">Full history <ArrowRight size={15} /></Link></div>
      {isLoading ? <p className="admin-loading">Loading your history…</p> : !data?.recentHistory.length ? <div className="admin-empty"><Clock3 size={24} /><p>Your watch history will appear here after you start a video.</p></div> : <div className="account-history-list">{data.recentHistory.map((item) => <Link className="account-history-row" href={`/watch/${item.videoId}`} key={item.videoId}><span className="account-history-play"><Play size={15} fill="currentColor" /></span><span className="account-history-info"><strong>{item.title}</strong><small>{item.category} · {formatPosition(item.lastPositionSeconds)} watched · {formatDate(item.watchedAt)}</small></span><ArrowRight size={16} /></Link>)}</div>}
    </section>
    <section className="admin-shortcuts account-shortcuts" aria-label="Account tools"><Link href="/account/history"><span className="shortcut-icon"><Clock3 size={18} /></span><span><strong>Watch history</strong><small>Resume any video you started</small></span><ArrowRight size={16} /></Link><Link href="/account/subscription"><span className="shortcut-icon"><CreditCard size={18} /></span><span><strong>Subscription</strong><small>View billing and payment status</small></span><ArrowRight size={16} /></Link></section>
  </div>
}
