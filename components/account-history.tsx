'use client'

import { useState } from 'react'
import Link from 'next/link'
import useSWR from 'swr'
import { Clock3, Play, Trash2 } from 'lucide-react'

type HistoryItem = { videoId: string; title: string; category: string; description: string; lastPositionSeconds: number; watchedAt: string }
type HistoryResponse = { history: HistoryItem[] }
const fetcher = async (url: string): Promise<HistoryResponse> => {
  const response = await fetch(url)
  if (!response.ok) throw new Error('Could not load your watch history.')
  return response.json()
}

function formatPosition(seconds: number) { return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` }
function formatDate(value: string) { return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value)) }

export function AccountHistory() {
  const { data, error, isLoading, mutate } = useSWR('/api/account/history', fetcher)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  async function clearHistory() {
    if (!window.confirm('Clear all watch history from your account?')) return
    setBusy(true); setMessage('')
    try {
      const response = await fetch('/api/account/history', { method: 'DELETE' })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not clear history.')
      await mutate(); setMessage('Watch history cleared.')
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : 'Could not clear history.') } finally { setBusy(false) }
  }
  return <div className="admin-page">
    <div className="admin-page-heading"><div><span className="section-kicker">YOUR CURSORY ACCOUNT</span><h1>Watch history</h1><p>Every video you’ve started, ready to pick up again.</p></div>{Boolean(data?.history.length) && <button className="admin-secondary-button" disabled={busy} onClick={() => void clearHistory()}><Trash2 size={16} /> Clear history</button>}</div>
    {error && <p className="admin-alert" role="alert">{error.message}</p>}{message && <p className="admin-success" role="status">{message}</p>}
    <section className="admin-panel"><div className="admin-panel-heading"><div><h2>Recently watched</h2><p>Your saved progress is private to your account.</p></div><span className="admin-count">{data?.history.length ?? 0} titles</span></div>
      {isLoading ? <p className="admin-loading">Loading history…</p> : !data?.history.length ? <div className="admin-empty"><Clock3 size={24} /><p>No videos in your history yet. Start watching and your progress will show here.</p><Link href="/" className="admin-primary-link">Browse videos</Link></div> : <div className="account-history-list">{data.history.map((item) => <Link className="account-history-row" href={`/watch/${item.videoId}`} key={item.videoId}><span className="account-history-play"><Play size={15} fill="currentColor" /></span><span className="account-history-info"><strong>{item.title}</strong><small>{item.category} · Resume at {formatPosition(item.lastPositionSeconds)} · Watched {formatDate(item.watchedAt)}</small></span><span className="account-resume">Resume</span></Link>)}</div>}
    </section>
  </div>
}
