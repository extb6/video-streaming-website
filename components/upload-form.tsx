'use client'
import { upload } from '@vercel/blob/client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { MAX_VIDEO_SIZE_BYTES, MIN_VIDEO_SIZE_BYTES } from '@/lib/video-upload'

const MAX_THUMBNAIL_SIZE = 5 * 1024 * 1024

type UploadPhase = 'preparing' | 'video' | 'thumbnail' | 'thumbnail-upload' | 'publishing' | 'complete'

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${Math.round(bytes)} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

async function generateThumbnail(videoFile: File): Promise<File> {
  const objectUrl = URL.createObjectURL(videoFile)
  try {
    const video = document.createElement('video')
    video.preload = 'metadata'
    video.muted = true
    video.playsInline = true
    video.src = objectUrl
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve()
      video.onerror = () => reject(new Error('Could not read a frame from this video. Upload a JPEG thumbnail instead.'))
    })
    video.currentTime = Math.min(1, Math.max(0, video.duration / 2))
    await new Promise<void>((resolve, reject) => {
      video.onseeked = () => resolve()
      video.onerror = () => reject(new Error('Could not generate a video thumbnail. Upload a JPEG thumbnail instead.'))
    })
    const canvas = document.createElement('canvas')
    canvas.width = Math.min(video.videoWidth, 1280)
    canvas.height = Math.round(canvas.width * video.videoHeight / video.videoWidth)
    canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height)
    const image = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.84))
    if (!image) throw new Error('Could not generate a video thumbnail. Upload a JPEG thumbnail instead.')
    return new File([image], 'thumbnail.jpg', { type: 'image/jpeg' })
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

async function cleanupDraft(id: string) {
  const response = await fetch(`/api/videos/${id}/cleanup`, { method: 'DELETE' })
  if (!response.ok) throw new Error('Could not remove the upload draft.')
}

export function UploadForm({ name, categories }: { name: string; categories: string[] }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [phase, setPhase] = useState<UploadPhase>('preparing')
  const [transfer, setTransfer] = useState({ loaded: 0, total: 0 })
  const [error, setError] = useState('')
  const phaseLabel: Record<UploadPhase, string> = { preparing: 'Preparing upload', video: 'Uploading video', thumbnail: 'Creating thumbnail', 'thumbnail-upload': 'Uploading thumbnail', publishing: 'Publishing video', complete: 'Published successfully' }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setBusy(true); setProgress(0); setPhase('preparing'); setTransfer({ loaded: 0, total: 0 })
    const data = new FormData(event.currentTarget)
    let videoId: string | null = null
    let publishAttempted = false
    let cleanupFailed = false
    const file = data.get('file')
    const suppliedThumbnail = data.get('thumbnail')
    if (!(file instanceof File) || !['video/mp4', 'video/webm'].includes(file.type) || file.size < MIN_VIDEO_SIZE_BYTES || file.size > MAX_VIDEO_SIZE_BYTES) { setError('Choose an MP4 or WebM video between 10 MB and 1 GB.'); setBusy(false); return }
    if (suppliedThumbnail instanceof File && suppliedThumbnail.size > 0 && (suppliedThumbnail.type !== 'image/jpeg' || suppliedThumbnail.size > MAX_THUMBNAIL_SIZE)) { setError('Choose a JPEG thumbnail up to 5 MB.'); setBusy(false); return }
    try {
      const create = await fetch('/api/videos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: data.get('title'), description: data.get('description'), category: data.get('category'), mimeType: file.type }) })
      if (!create.ok) throw new Error('Could not prepare your upload. Please try again.')
      const { id, pathname, thumbnailPath } = await create.json()
      videoId = id
      await upload(pathname, file, {
        access: 'private',
        handleUploadUrl: '/api/upload',
        multipart: true,
        contentType: file.type,
        onUploadProgress: ({ loaded, total, percentage }) => {
          const ratio = Math.min(1, Math.max(0, total > 0 ? loaded / total : percentage / 100))
          setPhase('video')
          setTransfer({ loaded, total: total || file.size })
          setProgress((current) => Math.max(current, Math.min(89, Math.round(ratio * 89))))
        },
      })
      setPhase('thumbnail')
      setProgress((current) => Math.max(current, 89))
      const thumbnail = suppliedThumbnail instanceof File && suppliedThumbnail.size > 0 ? suppliedThumbnail : await generateThumbnail(file)
      setPhase('thumbnail-upload')
      setTransfer({ loaded: 0, total: thumbnail.size })
      await upload(thumbnailPath, thumbnail, {
        access: 'private',
        handleUploadUrl: '/api/upload',
        contentType: 'image/jpeg',
        onUploadProgress: ({ loaded, total, percentage }) => {
          const ratio = Math.min(1, Math.max(0, total > 0 ? loaded / total : percentage / 100))
          setTransfer({ loaded, total: total || thumbnail.size })
          setProgress((current) => Math.max(current, Math.min(99, 90 + Math.round(ratio * 9))))
        },
      })
      setPhase('publishing')
      setProgress((current) => Math.max(current, 99))
      publishAttempted = true
      const publish = await fetch(`/api/videos/${id}/publish`, { method: 'POST' })
      if (!publish.ok) {
        try { await cleanupDraft(id) } catch { cleanupFailed = true }
        throw new Error('Upload completed, but the video could not be published. Please try again.')
      }
      setPhase('complete')
      setProgress(100)
      await new Promise((resolve) => setTimeout(resolve, 1200))
      router.push(`/?published=${encodeURIComponent(id)}`)
    } catch (cause) {
      if (videoId && !publishAttempted) {
        try { await cleanupDraft(videoId) } catch { cleanupFailed = true }
      }
      const message = cause instanceof Error ? cause.message : 'Upload failed. Please try again.'
      setError(cleanupFailed ? `${message} The temporary draft could not be removed.` : message)
    } finally { setBusy(false) }
  }
  return <div className="form-card"><span className="section-kicker">VIDEO UPLOAD</span><h1>Share your story.</h1><p>Welcome, {name}. Add your video to the Frame community.</p><form className="creator-form" onSubmit={submit}><label>Video title<input name="title" required maxLength={120} placeholder="Give your story a title" /></label><label>Description<textarea name="description" maxLength={2000} rows={4} placeholder="Tell viewers a little about your video" /></label><label>Category<select name="category" defaultValue={categories[0]} required>{categories.map((category) => <option key={category} value={category}>{category}</option>)}</select></label><label>Video file<input name="file" type="file" required accept="video/mp4,video/webm" /><small>MP4 or WebM, 10 MB–1 GB. Large uploads use multipart transfer.</small></label><label>Thumbnail image <span className="muted">(optional)</span><input name="thumbnail" type="file" accept="image/jpeg" /><small>Upload a JPEG up to 5 MB, or we&apos;ll create one from your video.</small></label>{busy && <div className="upload-progress"><p role="status">{phaseLabel[phase]} · {progress}%</p><progress aria-label="Upload and publish progress" max={100} value={progress} />{(phase === 'video' || phase === 'thumbnail-upload') && transfer.total > 0 && <small>{formatFileSize(transfer.loaded)} of {formatFileSize(transfer.total)} transferred</small>}</div>}{error && <p role="alert" className="form-error">{error}</p>}<button className="form-submit" disabled={busy}>{busy ? 'Uploading…' : 'Upload and publish'}</button></form></div>
}
