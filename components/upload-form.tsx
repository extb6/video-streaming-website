'use client'

import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { ArrowUpRight, Check, FileVideo2, ImagePlus, LoaderCircle, ShieldCheck, UploadCloud, X } from 'lucide-react'
import { Upload as TusUpload } from 'tus-js-client'
import { MAX_VIDEO_SIZE_BYTES, MIN_VIDEO_SIZE_BYTES } from '@/lib/video-upload'

const MAX_THUMBNAIL_SIZE = 5 * 1024 * 1024
const CHUNK_SIZE_BYTES = 6 * 1024 * 1024

type UploadPhase = 'preparing' | 'video' | 'thumbnail' | 'thumbnail-upload' | 'publishing' | 'complete'
type UploadTicket = { path: string; token: string }
type UploadPreparation = { id: string; endpoint: string; video: UploadTicket; thumbnail: UploadTicket }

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
      video.onerror = () => reject(new Error('Could not read a frame from this video. Choose a JPEG thumbnail instead.'))
    })
    video.currentTime = Math.min(1, Math.max(0, video.duration / 2))
    await new Promise<void>((resolve, reject) => {
      video.onseeked = () => resolve()
      video.onerror = () => reject(new Error('Could not generate a video thumbnail. Choose a JPEG thumbnail instead.'))
    })
    const canvas = document.createElement('canvas')
    canvas.width = Math.min(video.videoWidth, 1280)
    canvas.height = Math.round(canvas.width * video.videoHeight / video.videoWidth)
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Could not generate a video thumbnail. Choose a JPEG thumbnail instead.')
    context.drawImage(video, 0, 0, canvas.width, canvas.height)
    const image = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.84))
    if (!image) throw new Error('Could not generate a video thumbnail. Choose a JPEG thumbnail instead.')
    return new File([image], 'thumbnail.jpg', { type: 'image/jpeg' })
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

function uploadResumable(
  file: File,
  endpoint: string,
  ticket: UploadTicket,
  onProgress: (loaded: number, total: number) => void,
) {
  return new Promise<void>((resolve, reject) => {
    const upload = new TusUpload(file, {
      endpoint,
      headers: { 'x-signature': ticket.token },
      metadata: {
        bucketName: 'frame-private-videos',
        objectName: ticket.path,
        contentType: file.type,
        cacheControl: '3600',
      },
      chunkSize: CHUNK_SIZE_BYTES,
      fingerprint: async () => `${ticket.path}:${file.name}:${file.size}:${file.lastModified}`,
      retryDelays: [0, 3000, 5000, 10000, 20000],
      uploadDataDuringCreation: true,
      removeFingerprintOnSuccess: true,
      onError: reject,
      onProgress,
      onSuccess: () => resolve(),
    })

    upload.findPreviousUploads().then((previousUploads) => {
      if (previousUploads.length) upload.resumeFromPreviousUpload(previousUploads[0])
      upload.start()
    }).catch(reject)
  })
}

async function cleanupDraft(id: string) {
  const response = await fetch(`/api/videos/${id}/cleanup`, { method: 'DELETE' })
  if (!response.ok) throw new Error('Could not remove the upload draft.')
}

export function UploadForm({ name, categories }: { name: string; categories: string[] }) {
  const router = useRouter()
  const videoInput = useRef<HTMLInputElement>(null)
  const thumbnailInput = useRef<HTMLInputElement>(null)
  const [videoFile, setVideoFile] = useState<File | null>(null)
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [phase, setPhase] = useState<UploadPhase>('preparing')
  const [transfer, setTransfer] = useState({ loaded: 0, total: 0 })
  const [error, setError] = useState('')
  const phaseLabel: Record<UploadPhase, string> = {
    preparing: 'Preparing a secure upload',
    video: 'Uploading your video',
    thumbnail: 'Creating your thumbnail',
    'thumbnail-upload': 'Uploading your thumbnail',
    publishing: 'Publishing to Frame',
    complete: 'Published successfully',
  }

  function selectVideo(file?: File) {
    if (!file) return
    setVideoFile(file)
    setError('')
  }

  function selectThumbnail(file?: File) {
    if (!file) return
    setThumbnailFile(file)
    setError('')
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    const form = new FormData(event.currentTarget)
    const file = videoFile
    const suppliedThumbnail = thumbnailFile

    if (!file || !['video/mp4', 'video/webm'].includes(file.type) || file.size < MIN_VIDEO_SIZE_BYTES || file.size > MAX_VIDEO_SIZE_BYTES) {
      setError('Choose an MP4 or WebM video between 10 MB and 1 GB.')
      return
    }
    if (suppliedThumbnail && (suppliedThumbnail.type !== 'image/jpeg' || suppliedThumbnail.size > MAX_THUMBNAIL_SIZE)) {
      setError('Choose a JPEG thumbnail up to 5 MB.')
      return
    }

    setBusy(true)
    setProgress(0)
    setPhase('preparing')
    setTransfer({ loaded: 0, total: file.size })
    let videoId: string | null = null
    let publishAttempted = false
    let cleanupFailed = false

    try {
      const create = await fetch('/api/videos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: form.get('title'),
          description: form.get('description'),
          category: form.get('category'),
          mimeType: file.type,
        }),
      })
      const preparation = await create.json().catch(() => null) as UploadPreparation | { error?: string } | null
      if (!create.ok || !preparation || !('video' in preparation)) {
        throw new Error(preparation && 'error' in preparation && preparation.error ? preparation.error : 'Could not prepare your upload. Please try again.')
      }

      videoId = preparation.id
      setPhase('video')
      await uploadResumable(file, preparation.endpoint, preparation.video, (loaded, total) => {
        const ratio = Math.min(1, Math.max(0, total > 0 ? loaded / total : 0))
        setTransfer({ loaded, total: total || file.size })
        setProgress((current) => Math.max(current, Math.min(84, Math.round(ratio * 84))))
      })

      setPhase('thumbnail')
      setProgress((current) => Math.max(current, 85))
      const thumbnail = suppliedThumbnail ?? await generateThumbnail(file)
      setPhase('thumbnail-upload')
      setTransfer({ loaded: 0, total: thumbnail.size })
      await uploadResumable(thumbnail, preparation.endpoint, preparation.thumbnail, (loaded, total) => {
        const ratio = Math.min(1, Math.max(0, total > 0 ? loaded / total : 0))
        setTransfer({ loaded, total: total || thumbnail.size })
        setProgress((current) => Math.max(current, Math.min(97, 86 + Math.round(ratio * 11))))
      })

      setPhase('publishing')
      setProgress((current) => Math.max(current, 98))
      publishAttempted = true
      const publish = await fetch(`/api/videos/${preparation.id}/publish`, { method: 'POST' })
      if (!publish.ok) {
        try { await cleanupDraft(preparation.id) } catch { cleanupFailed = true }
        throw new Error('Upload finished, but publishing failed. Please try again.')
      }

      setPhase('complete')
      setProgress(100)
      await new Promise((resolve) => setTimeout(resolve, 900))
      router.push(`/?published=${encodeURIComponent(preparation.id)}`)
    } catch (cause) {
      if (videoId && !publishAttempted) {
        try { await cleanupDraft(videoId) } catch { cleanupFailed = true }
      }
      const message = cause instanceof Error ? cause.message : 'Upload failed. Please try again.'
      setError(cleanupFailed ? `${message} The temporary draft could not be removed.` : message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="upload-studio" onSubmit={submit}>
      <section className="upload-card upload-media-card" aria-labelledby="upload-media-heading">
        <div className="upload-card-heading">
          <div>
            <span className="section-kicker">MEDIA</span>
            <h2 id="upload-media-heading">Bring your footage</h2>
            <p>Large files transfer directly to private storage and can resume after interruptions.</p>
          </div>
          <span className="upload-shield"><ShieldCheck aria-hidden="true" size={17} /> Private</span>
        </div>

        <div className={`upload-dropzone${videoFile ? ' upload-dropzone-ready' : ''}`} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); selectVideo(event.dataTransfer.files[0]) }}>
          <input ref={videoInput} id="video-file" className="sr-only" type="file" required accept="video/mp4,video/webm" onChange={(event) => selectVideo(event.target.files?.[0])} aria-describedby="video-file-help" />
          <div className="upload-drop-icon"><UploadCloud aria-hidden="true" size={23} /></div>
          {videoFile ? (
            <div className="upload-picked-file">
              <div className="upload-picked-copy"><strong>{videoFile.name}</strong><span>{formatFileSize(videoFile.size)} · {videoFile.type === 'video/webm' ? 'WebM video' : 'MP4 video'}</span></div>
              <button className="upload-remove-file" type="button" aria-label="Remove video file" onClick={() => { setVideoFile(null); if (videoInput.current) videoInput.current.value = '' }}><X aria-hidden="true" size={17} /></button>
            </div>
          ) : (
            <div className="upload-drop-copy"><strong>Drop your video here</strong><span>or choose a file from your device</span></div>
          )}
          <label className="upload-file-button" htmlFor="video-file">{videoFile ? 'Replace video' : 'Choose video'}</label>
          <small id="video-file-help">MP4 or WebM · 10 MB–1 GB · resumable upload</small>
        </div>

        <div className="thumbnail-upload-row">
          <div className="thumbnail-copy">
            <span className="thumbnail-icon"><ImagePlus aria-hidden="true" size={19} /></span>
            <div><strong>Cover image</strong><small>{thumbnailFile ? `${thumbnailFile.name} · ${formatFileSize(thumbnailFile.size)}` : 'Add a JPEG, or we’ll select a frame for you.'}</small></div>
          </div>
          <input ref={thumbnailInput} id="thumbnail-file" className="sr-only" type="file" accept="image/jpeg" onChange={(event) => selectThumbnail(event.target.files?.[0])} aria-describedby="thumbnail-file-help" />
          <label className="thumbnail-file-button" htmlFor="thumbnail-file">{thumbnailFile ? 'Replace' : 'Add JPEG'}</label>
          {thumbnailFile && <button className="upload-remove-file" type="button" aria-label="Remove cover image" onClick={() => { setThumbnailFile(null); if (thumbnailInput.current) thumbnailInput.current.value = '' }}><X aria-hidden="true" size={17} /></button>}
          <small id="thumbnail-file-help" className="sr-only">Optional JPEG image up to 5 MB.</small>
        </div>
      </section>

      <section className="upload-card upload-details-card" aria-labelledby="upload-details-heading">
        <div className="upload-card-heading">
          <div>
            <span className="section-kicker">STORY DETAILS</span>
            <h2 id="upload-details-heading">Give it a frame</h2>
            <p>A few details help viewers find the story.</p>
          </div>
          <span className="upload-owner">Adding as <strong>{name}</strong></span>
        </div>

        <div className="upload-fields">
          <label className="upload-field">Title<input name="title" required maxLength={120} placeholder="Give your story a title" /></label>
          <label className="upload-field">Description<textarea name="description" maxLength={2000} rows={4} placeholder="What should viewers know?" /></label>
          <label className="upload-field">Category<select name="category" defaultValue={categories[0] ?? ''} required disabled={!categories.length}>{categories.length ? categories.map((category) => <option key={category} value={category}>{category}</option>) : <option value="">No categories available</option>}</select></label>
        </div>

        {busy && (
          <div className="upload-transfer" aria-live="polite">
            <div className="upload-transfer-heading"><span>{phaseLabel[phase]}</span><strong>{progress}%</strong></div>
            <progress aria-label="Upload and publish progress" max={100} value={progress} />
            {(phase === 'video' || phase === 'thumbnail-upload') && transfer.total > 0 && <small>{formatFileSize(transfer.loaded)} of {formatFileSize(transfer.total)} transferred</small>}
            <div className="upload-step-status">
              <span className={progress >= 84 ? 'is-complete' : phase === 'video' ? 'is-active' : ''}>{progress >= 84 ? <Check aria-hidden="true" size={14} /> : <FileVideo2 aria-hidden="true" size={14} />} Video</span>
              <span className={progress >= 97 ? 'is-complete' : phase === 'thumbnail' || phase === 'thumbnail-upload' ? 'is-active' : ''}>{progress >= 97 ? <Check aria-hidden="true" size={14} /> : <ImagePlus aria-hidden="true" size={14} />} Cover</span>
              <span className={phase === 'complete' ? 'is-complete' : phase === 'publishing' ? 'is-active' : ''}>{phase === 'complete' ? <Check aria-hidden="true" size={14} /> : phase === 'publishing' ? <LoaderCircle aria-hidden="true" size={14} className="upload-spinner" /> : <ArrowUpRight aria-hidden="true" size={14} />} Publish</span>
            </div>
          </div>
        )}

        {error && <p role="alert" className="form-error upload-error">{error}</p>}
        <div className="upload-submit-row">
          <p><ShieldCheck aria-hidden="true" size={15} /> Uploads are private until they’re published.</p>
          <button className="upload-publish-button" disabled={busy || !categories.length}>{busy ? <><LoaderCircle aria-hidden="true" size={17} className="upload-spinner" /> Uploading</> : <>Upload and publish <ArrowUpRight aria-hidden="true" size={17} /></>}</button>
        </div>
      </section>
    </form>
  )
}
