'use client'

import Link from 'next/link'
import useSWR from 'swr'
import { ArrowRight, Clapperboard, Eye, Users, ShieldCheck, Megaphone, CreditCard, Sparkles } from 'lucide-react'

type Overview = {
  metrics: { videos: number; published: number; members: number; admins: number; ads: number; premium: number; pendingPayments: number }
  latestVideos: { id: string; title: string; category: string; published: boolean; uploader: string | null; createdAt: string }[]
}

const fetcher = async (url: string): Promise<Overview> => {
  const response = await fetch(url)
  if (!response.ok) throw new Error('Could not load the admin overview.')
  return response.json()
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value))
}

export function AdminOverview() {
  const { data, error, isLoading } = useSWR('/api/admin/overview', fetcher)
  const metrics = data?.metrics
  const cards = [
    { label: 'Total videos', value: metrics?.videos, icon: Clapperboard },
    { label: 'Published', value: metrics?.published, icon: Eye },
    { label: 'Registered members', value: metrics?.members, icon: Users },
    { label: 'Administrators', value: metrics?.admins, icon: ShieldCheck },
    { label: 'Active ad campaigns', value: metrics?.ads, icon: Megaphone },
    { label: 'Premium members', value: metrics?.premium, icon: Sparkles },
    { label: 'Payments to review', value: metrics?.pendingPayments, icon: CreditCard },
  ]

  return <div className="admin-page">
    <div className="admin-page-heading"><div><span className="section-kicker">CURSORY STUDIO</span><h1>Overview</h1><p>Your catalog and community at a glance.</p></div><Link className="admin-primary-link" href="/admin/upload">Upload a video <ArrowRight size={16} /></Link></div>
    {error && <p className="admin-alert" role="alert">{error.message}</p>}
    <section className="admin-metrics" aria-label="Platform metrics">{cards.map(({ label, value, icon: Icon }) => <article className="admin-metric" key={label}><div className="admin-metric-top"><span>{label}</span><Icon size={18} aria-hidden="true" /></div><strong className="font-mono tabular-nums">{isLoading ? '—' : (value ?? 0).toLocaleString()}</strong></article>)}</section>
    <section className="admin-panel">
      <div className="admin-panel-heading"><div><h2>Recent videos</h2><p>The latest additions to your catalog.</p></div><Link className="admin-subtle-link" href="/admin/videos">Manage videos <ArrowRight size={15} /></Link></div>
      {!data?.latestVideos.length && !isLoading ? <div className="admin-empty"><Clapperboard size={24} /><p>No videos yet. Upload your first title to start the catalog.</p></div> : <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Title</th><th>Category</th><th>Added by</th><th>Date</th><th>Status</th></tr></thead><tbody>{data?.latestVideos.map((video) => <tr key={video.id}><td><Link href={`/watch/${video.id}`} className="admin-table-title">{video.title}</Link></td><td>{video.category}</td><td>{video.uploader || 'Account removed'}</td><td>{formatDate(video.createdAt)}</td><td><span className={`status-pill${video.published ? ' published' : ''}`}>{video.published ? 'Published' : 'Unpublished'}</span></td></tr>)}</tbody></table></div>}
    </section>
    <section className="admin-shortcuts" aria-label="Admin tools"><Link href="/admin/users"><span className="shortcut-icon"><Users size={18} /></span><span><strong>Member access</strong><small>Manage account roles and access</small></span><ArrowRight size={16} /></Link><Link href="/admin/ads"><span className="shortcut-icon"><Megaphone size={18} /></span><span><strong>Ad campaigns</strong><small>Schedule ads for free members</small></span><ArrowRight size={16} /></Link><Link href="/admin/payments"><span className="shortcut-icon"><CreditCard size={18} /></span><span><strong>Payments</strong><small>Configure manual payments and review requests</small></span><ArrowRight size={16} /></Link><Link href="/admin/settings"><span className="shortcut-icon"><ShieldCheck size={18} /></span><span><strong>Platform settings</strong><small>Maintain categories and upload rules</small></span><ArrowRight size={16} /></Link></section>
  </div>
}
