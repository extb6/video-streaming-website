'use client'

import { useMemo, useState, type FormEvent } from 'react'
import useSWR from 'swr'
import { Check, Edit3, Eye, EyeOff, Search, Trash2, X } from 'lucide-react'

type VideoRecord = { id: string; title: string; description: string; category: string; createdAt: string; published: boolean; premiumOnly: boolean; isShort: boolean; viewCount: number; uploader: string | null }
type VideoResponse = { videos: VideoRecord[]; categories: string[] }
const fetcher = async (url: string): Promise<VideoResponse> => {
  const response = await fetch(url)
  if (!response.ok) throw new Error('Could not load videos.')
  return response.json()
}

export function AdminVideos() {
  const { data, error, isLoading, mutate } = useSWR('/api/admin/videos', fetcher)
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<VideoRecord | null>(null)
  const [busyId, setBusyId] = useState('')
  const [message, setMessage] = useState('')
  const [formError, setFormError] = useState('')
  const videos = useMemo(() => data?.videos.filter((video) => `${video.title} ${video.description} ${video.category} ${video.uploader ?? ''}`.toLowerCase().includes(query.toLowerCase())) ?? [], [data?.videos, query])

  async function updateVideo(id: string, body: Record<string, unknown>) {
    const response = await fetch(`/api/admin/videos/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const result = await response.json()
    if (!response.ok) throw new Error(result.error || 'Could not update video.')
    await mutate()
  }

  async function saveVideo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editing) return
    setBusyId(editing.id); setFormError(''); setMessage('')
    const form = new FormData(event.currentTarget)
    try {
      await updateVideo(editing.id, { title: form.get('title'), description: form.get('description'), category: form.get('category'), published: form.get('published') === 'on', premiumOnly: form.get('premiumOnly') === 'on' })
      setEditing(null); setMessage('Video details saved.')
    } catch (cause) { setFormError(cause instanceof Error ? cause.message : 'Could not update video.') } finally { setBusyId('') }
  }

  async function togglePublished(video: VideoRecord) {
    setBusyId(video.id); setMessage(''); setFormError('')
    try { await updateVideo(video.id, { published: !video.published }); setMessage(video.published ? 'Video unpublished.' : 'Video published.') }
    catch (cause) { setFormError(cause instanceof Error ? cause.message : 'Could not update video.') } finally { setBusyId('') }
  }

  async function deleteVideo(video: VideoRecord) {
    if (!window.confirm(`Delete “${video.title}”? This also removes its stored video file.`)) return
    setBusyId(video.id); setMessage(''); setFormError('')
    try {
      const response = await fetch(`/api/admin/videos/${video.id}`, { method: 'DELETE' })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not delete video.')
      await mutate(); setMessage('Video and stored file deleted.')
    } catch (cause) { setFormError(cause instanceof Error ? cause.message : 'Could not delete video.') } finally { setBusyId('') }
  }

  return <div className="admin-page admin-videos-page">
    <div className="admin-page-heading"><div><span className="section-kicker">CATALOG</span><h1>Videos</h1><p>Manage video and Shorts formats, edit metadata, and control what appears in the catalog.</p></div><span className="admin-count">{data?.videos.length ?? 0} titles</span></div>
    <div className="admin-toolbar"><label className="admin-search"><Search size={17} /><span className="sr-only">Search videos</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search title, category, or uploader" /></label><span className="admin-toolbar-note">Up to 200 recent titles</span></div>
    {message && <p className="admin-success" role="status">{message}</p>}{(error || formError) && <p className="admin-alert" role="alert">{formError || error?.message}</p>}
    <section className="admin-panel"><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Video</th><th>Category</th><th>Format</th><th>Uploader</th><th>Views</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>{videos.map((video) => <tr key={video.id}><td data-label="Video"><strong className="admin-table-title">{video.title}</strong><small className="admin-table-subtitle">Added {new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(video.createdAt))}</small></td><td data-label="Category">{video.category}</td><td data-label="Format">{video.isShort ? 'Short' : 'Standard'}</td><td data-label="Uploader">{video.uploader || 'Account removed'}</td><td data-label="Views">{video.viewCount.toLocaleString()}</td><td data-label="Status"><span className={`status-pill${video.published ? ' published' : ''}`}>{video.published ? 'Published' : 'Unpublished'}</span><small className="admin-table-subtitle">{video.premiumOnly ? 'Premium only' : 'Public access'}</small></td><td className="admin-video-actions"><div className="admin-row-actions"><button className="admin-icon-action" type="button" onClick={() => { setEditing(video); setFormError('') }} aria-label={`Edit ${video.title}`}><Edit3 size={16} /></button><button className="admin-icon-action" type="button" disabled={busyId === video.id} onClick={() => void togglePublished(video)} aria-label={video.published ? `Unpublish ${video.title}` : `Publish ${video.title}`}>{video.published ? <EyeOff size={16} /> : <Eye size={16} />}</button><button className="admin-icon-action danger" type="button" disabled={busyId === video.id} onClick={() => void deleteVideo(video)} aria-label={`Delete ${video.title}`}><Trash2 size={16} /></button></div></td></tr>)}</tbody></table>{!isLoading && !videos.length && <div className="admin-empty"><Search size={22} /><p>{query ? 'No videos match that search.' : 'Your video catalog is empty.'}</p></div>}{isLoading && <p className="admin-loading" role="status">Loading catalog…</p>}</div></section>
    {editing && <div className="admin-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditing(null) }}><section className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="edit-video-title"><div className="admin-modal-heading"><div><span className="section-kicker">VIDEO DETAILS</span><h2 id="edit-video-title">Edit video</h2></div><button className="admin-icon-action" type="button" onClick={() => setEditing(null)} aria-label="Close edit dialog"><X size={18} /></button></div><form className="admin-form" onSubmit={saveVideo}><label>Title<input name="title" defaultValue={editing.title} maxLength={120} required /></label><label>Description<textarea name="description" defaultValue={editing.description} rows={5} maxLength={2000} /></label><label>Category<select name="category" defaultValue={editing.category}>{(data?.categories ?? []).map((category) => <option key={category} value={category}>{category}</option>)}</select></label><label className="admin-checkbox"><input type="checkbox" name="published" defaultChecked={editing.published} /><span><strong>Published</strong><small>Visible in the public video catalog</small></span></label><label className="admin-checkbox"><input type="checkbox" name="premiumOnly" defaultChecked={editing.premiumOnly} /><span><strong>Premium access</strong><small>Require an active Premium membership to watch</small></span></label>{formError && <p className="admin-alert" role="alert">{formError}</p>}<div className="admin-modal-actions"><button className="admin-secondary-button" type="button" onClick={() => setEditing(null)}>Cancel</button><button className="admin-primary-button" disabled={busyId === editing.id}><Check size={16} />Save changes</button></div></form></section></div>}
  </div>
}
