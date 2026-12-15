'use client'

import Link from 'next/link'
import useSWR from 'swr'
import { ThumbsDown, ThumbsUp } from 'lucide-react'

type ReactionState = { likes: number; dislikes: number; reaction: 'like' | 'dislike' | null; authenticated: boolean }
const fetcher = async (url: string): Promise<ReactionState> => { const response = await fetch(url); if (!response.ok) throw new Error('Could not load reactions.'); return response.json() }

export function VideoReactions({ videoId, compact = false }: { videoId: string; compact?: boolean }) {
  const { data, error, mutate } = useSWR(`/api/videos/${videoId}/reaction`, fetcher)
  async function react(reaction: 'like' | 'dislike') {
    if (!data?.authenticated) return
    const next = data.reaction === reaction ? null : reaction
    await mutate(async () => {
      const response = await fetch(`/api/videos/${videoId}/reaction`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reaction: next }) })
      if (!response.ok) throw new Error('Could not save your reaction.')
      return fetcher(`/api/videos/${videoId}/reaction`)
    }, { optimisticData: { ...data, reaction: next, likes: data.likes + (next === 'like' ? 1 : 0) - (data.reaction === 'like' ? 1 : 0), dislikes: data.dislikes + (next === 'dislike' ? 1 : 0) - (data.reaction === 'dislike' ? 1 : 0) }, rollbackOnError: true, revalidate: false })
  }
  if (error) return <p className="admin-footnote" role="status">Reactions are temporarily unavailable.</p>
  return <>
    <button type="button" className={`reaction-button${data?.reaction === 'like' ? ' selected' : ''}`} aria-label={`Like video${data ? `, ${data.likes} likes` : ''}`} aria-pressed={data?.reaction === 'like'} disabled={!data || !data.authenticated} onClick={() => void react('like')}><ThumbsUp aria-hidden="true" size={16} /><span>{data?.likes ?? '—'}</span></button>
    <button type="button" className={`reaction-button${data?.reaction === 'dislike' ? ' selected' : ''}`} aria-label={`Dislike video${data ? `, ${data.dislikes} dislikes` : ''}`} aria-pressed={data?.reaction === 'dislike'} disabled={!data || !data.authenticated} onClick={() => void react('dislike')}><ThumbsDown aria-hidden="true" size={16} /><span>{data?.dislikes ?? '—'}</span></button>
    {data && !data.authenticated && !compact && <Link className="admin-subtle-link" href={`/sign-in?redirectTo=${encodeURIComponent(`/watch/${videoId}`)}`}>Sign in to react</Link>}
  </>
}
