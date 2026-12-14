'use client'
import { upload } from '@vercel/blob/client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { authClient } from '@/lib/auth-client'

export function SignOutButton() {
  const router = useRouter()
  return <button className="text-button" onClick={async () => { await authClient.signOut(); router.push('/'); router.refresh() }}>Sign out</button>
}

export function UploadForm({ name }: { name: string }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState('')
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setBusy(true); setProgress(0)
    const data = new FormData(event.currentTarget)
    const file = data.get('file')
    if (!(file instanceof File) || !['video/mp4', 'video/webm'].includes(file.type) || file.size === 0 || file.size > 200 * 1024 * 1024) { setError('Choose an MP4 or WebM video up to 200 MB.'); setBusy(false); return }
    try {
      const create = await fetch('/api/videos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: data.get('title'), description: data.get('description'), category: data.get('category'), mimeType: file.type }) })
      if (!create.ok) throw new Error('Could not prepare your upload. Please try again.')
      const { id, pathname } = await create.json()
      await upload(pathname, file, { access: 'private', handleUploadUrl: '/api/upload', multipart: file.size > 10 * 1024 * 1024, contentType: file.type, onUploadProgress: ({ percentage }) => setProgress(Math.round(percentage)) })
      const publish = await fetch(`/api/videos/${id}/publish`, { method: 'POST' })
      if (!publish.ok) throw new Error('Upload completed, but the video could not be published. Please try again.')
      router.push(`/watch/${id}`); router.refresh()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Upload failed. Please try again.') } finally { setBusy(false) }
  }
  return <div className="form-card"><div className="form-topline"><span className="section-kicker">ADMIN DASHBOARD</span><SignOutButton /></div><h1>Share your story.</h1><p>Welcome, {name}. Add your video to the Frame community.</p><form className="creator-form" onSubmit={submit}><label>Video title<input name="title" required maxLength={120} placeholder="Give your story a title" /></label><label>Description<textarea name="description" maxLength={2000} rows={4} placeholder="Tell viewers a little about your video" /></label><label>Category<select name="category" defaultValue="Film"><option>Film</option><option>Travel</option><option>Music</option><option>Art &amp; design</option><option>Stories</option></select></label><label>Video file<input name="file" type="file" required accept="video/mp4,video/webm" /><small>MP4 or WebM, up to 200 MB.</small></label>{busy && <p role="status">Uploading: {progress}%</p>}{error && <p role="alert" className="form-error">{error}</p>}<button className="form-submit" disabled={busy}>{busy ? 'Uploading…' : 'Upload and publish'}</button></form></div>
}
