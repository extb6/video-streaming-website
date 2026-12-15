'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import useSWR from 'swr'
import { UserAvatar } from '@/components/user-avatar'

type VideoComment = { id: string; body: string; author: string; authorImage: string | null; createdAt: string; adminReply: string | null; adminReplyBy: string | null; adminReplyImage: string | null; adminReplyAt: string | null }
type CommentsResponse = { comments: VideoComment[]; commentCount: number; authenticated: boolean }

const fetcher = async (url: string): Promise<CommentsResponse> => {
  const response = await fetch(url, { cache: 'no-store' })
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || 'Could not load comments.')
  return result
}

export function VideoComments({ videoId }: { videoId: string }) {
  const { data, error, isLoading, mutate } = useSWR(`/api/videos/${videoId}/comments`, fetcher)
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const comment = body.trim()
    if (!comment || comment.length > 2000) {
      setFormError('Comments must be between 1 and 2,000 characters.')
      return
    }
    setBusy(true)
    setFormError('')
    try {
      const response = await fetch(`/api/videos/${videoId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: comment }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not post comment.')
      setBody('')
      await mutate()
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'Could not post comment.')
    } finally {
      setBusy(false)
    }
  }

  return <section className="video-comments" id="comments" aria-labelledby="comments-heading">
    <div className="video-comments-heading"><div><span className="section-kicker">COMMUNITY</span><h2 id="comments-heading">Comments</h2></div><span className="video-comments-count">{data?.commentCount ?? 0}</span></div>
    {data?.authenticated ? <form className="video-comment-form" onSubmit={submit}>
      <label className="sr-only" htmlFor="video-comment-input">Write a comment</label>
      <textarea id="video-comment-input" value={body} onChange={(event) => setBody(event.target.value)} maxLength={2000} rows={3} placeholder="Add to the conversation…" />
      {formError && <p className="admin-alert" role="alert">{formError}</p>}
      <div><span>{body.length}/2,000</span><button className="admin-primary-button" type="submit" disabled={busy || !body.trim()}>{busy ? 'Posting…' : 'Post comment'}</button></div>
    </form> : data ? <p className="video-comments-signin"><Link href={`/sign-in?redirectTo=${encodeURIComponent(`/watch/${videoId}#comments`)}`}>Sign in</Link> to join the conversation.</p> : null}
    {error && <p className="admin-alert" role="alert">{error.message}</p>}
    {isLoading ? <p className="admin-loading" role="status">Loading comments…</p> : data?.comments.length ? <ol className="video-comment-list">{data.comments.map((comment) => <li className="video-comment" key={comment.id}>
      <UserAvatar imageUrl={comment.authorImage} name={comment.author} className="video-comment-avatar" />
      <div className="video-comment-content"><div className="video-comment-meta"><strong>{comment.author}</strong><time dateTime={comment.createdAt}>{new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(new Date(comment.createdAt))}</time></div><p>{comment.body}</p>{comment.adminReply && <div className="video-comment-reply"><div className="video-comment-meta"><UserAvatar imageUrl={comment.adminReplyImage} name={comment.adminReplyBy || 'Studio'} className="video-comment-reply-avatar" /><strong>{comment.adminReplyBy || 'Studio'}</strong><span className="video-comment-staff-label">Studio reply</span>{comment.adminReplyAt && <time dateTime={comment.adminReplyAt}>{new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(new Date(comment.adminReplyAt))}</time>}</div><p>{comment.adminReply}</p></div>}</div>
    </li>)}</ol> : data ? <p className="video-comments-empty">No comments yet. Start the conversation.</p> : null}
  </section>
}
