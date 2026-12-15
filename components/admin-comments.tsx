'use client'

import { useMemo, useState } from 'react'
import useSWR from 'swr'
import { MessageSquareReply, Search } from 'lucide-react'
import { UserAvatar } from '@/components/user-avatar'

type CommentRow = {
  id: string
  videoId: string
  videoTitle: string
  body: string
  author: string
  authorImage: string | null
  createdAt: string
  adminReply: string | null
  adminReplyBy: string | null
  adminReplyImage: string | null
  adminReplyAt: string | null
}

type CommentsPage = { comments: CommentRow[]; total: number; hasMore: boolean; nextOffset: number; error?: string }
const fetcher = async (url: string): Promise<CommentsPage> => {
  const response = await fetch(url, { cache: 'no-store' })
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || 'Could not load comments.')
  return result
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

export function AdminComments() {
  const { data, error, isLoading, mutate } = useSWR('/api/admin/comments', fetcher)
  const [query, setQuery] = useState('')
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [busyId, setBusyId] = useState('')
  const [message, setMessage] = useState('')
  const [formError, setFormError] = useState('')
  const [olderComments, setOlderComments] = useState<CommentRow[]>([])
  const [nextOffset, setNextOffset] = useState(100)
  const [hasMoreOlder, setHasMoreOlder] = useState(false)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const comments = useMemo(() => [...(data?.comments ?? []), ...olderComments].filter((comment) => `${comment.author} ${comment.videoTitle} ${comment.body}`.toLowerCase().includes(query.toLowerCase())), [data?.comments, olderComments, query])

  async function loadOlderComments() {
    setLoadingOlder(true)
    setFormError('')
    try {
      const response = await fetch(`/api/admin/comments?offset=${nextOffset}`, { cache: 'no-store' })
      const result = await response.json() as CommentsPage
      if (!response.ok) throw new Error(result.error || 'Could not load older comments.')
      setOlderComments((current) => [...current, ...result.comments])
      setNextOffset(result.nextOffset)
      setHasMoreOlder(result.hasMore)
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'Could not load older comments.')
    } finally {
      setLoadingOlder(false)
    }
  }

  async function saveReply(comment: CommentRow, remove = false) {
    const reply = remove ? '' : drafts[comment.id] ?? comment.adminReply ?? ''
    if (reply.trim().length > 2000) {
      setFormError('Replies must be 2,000 characters or fewer.')
      return
    }
    setBusyId(comment.id)
    setMessage('')
    setFormError('')
    try {
      const response = await fetch('/api/admin/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ commentId: comment.id, reply }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not save the reply.')
      setDrafts((current) => {
        const next = { ...current }
        delete next[comment.id]
        return next
      })
      setMessage(reply.trim() ? 'Your reply is now visible on the video.' : 'The administrator reply was removed.')
      setOlderComments([])
      setNextOffset(100)
      setHasMoreOlder(false)
      await mutate()
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'Could not save the reply.')
    } finally {
      setBusyId('')
    }
  }

  return <div className="admin-page">
    <div className="admin-page-heading"><div><span className="section-kicker">COMMUNITY</span><h1>Comments</h1><p>Review conversations across your catalog and reply as the studio.</p></div></div>
    <div className="admin-toolbar"><label className="admin-search"><Search size={17} /><span className="sr-only">Search comments</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search comments, members, or videos" /></label><span className="admin-toolbar-note">{data?.total ?? 0} comments · showing {comments.length}</span></div>
    {message && <p className="admin-success" role="status">{message}</p>}{(error || formError) && <p className="admin-alert" role="alert">{formError || error?.message}</p>}
    {isLoading ? <p className="admin-loading" role="status">Loading comments…</p> : !comments.length ? <section className="admin-panel admin-empty"><MessageSquareReply size={24} /><p>{data?.comments.length ? 'No comments match this search.' : 'No comments yet. New conversations will appear here.'}</p></section> : <div className="admin-comment-list">{comments.map((comment) => <article className="admin-panel admin-comment-card" key={comment.id}>
      <div className="admin-comment-heading"><div className="admin-comment-author"><UserAvatar imageUrl={comment.authorImage} name={comment.author} /><div><strong>{comment.author}</strong><span>{formatDate(comment.createdAt)}</span></div></div><a className="admin-subtle-link" href={`/watch/${comment.videoId}#comments`}>{comment.videoTitle}</a></div>
      <p className="admin-comment-body">{comment.body}</p>
      {comment.adminReply && <div className="admin-comment-existing-reply"><div className="admin-comment-author"><UserAvatar imageUrl={comment.adminReplyImage} name={comment.adminReplyBy || 'Studio'} /><div><strong>{comment.adminReplyBy || 'Studio'}</strong><span>{comment.adminReplyAt ? formatDate(comment.adminReplyAt) : 'Studio reply'}</span></div></div><p>{comment.adminReply}</p></div>}
      <label className="admin-comment-reply-field"><span>{comment.adminReply ? 'Edit your reply' : 'Reply as studio'}</span><textarea value={drafts[comment.id] ?? comment.adminReply ?? ''} onChange={(event) => setDrafts((current) => ({ ...current, [comment.id]: event.target.value }))} maxLength={2000} rows={3} placeholder="Write a thoughtful response…" /><small>{(drafts[comment.id] ?? comment.adminReply ?? '').length}/2,000 characters</small></label>
      <div className="admin-comment-actions"><button className="admin-primary-button" type="button" disabled={busyId === comment.id || !(drafts[comment.id] ?? comment.adminReply ?? '').trim()} onClick={() => void saveReply(comment)}><MessageSquareReply size={16} />{busyId === comment.id ? 'Saving…' : comment.adminReply ? 'Update reply' : 'Post reply'}</button>{comment.adminReply && <button className="admin-text-action" type="button" disabled={busyId === comment.id} onClick={() => void saveReply(comment, true) }>Remove reply</button>}</div>
    </article>)}</div>}
    {hasMoreOlder || (!olderComments.length && data?.hasMore) ? <button className="admin-secondary-button" type="button" disabled={loadingOlder} onClick={() => void loadOlderComments()}>{loadingOlder ? 'Loading older comments…' : 'Load older comments'}</button> : null}
  </div>
}
