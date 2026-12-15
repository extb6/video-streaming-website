'use client'

import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { ArrowUpRight, Check, FileVideo2, ImagePlus, LoaderCircle, Play, ShieldCheck, UploadCloud, X } from 'lucide-react'
import { Upload as TusUpload } from 'tus-js-client'
import { MAX_VIDEO_SIZE_BYTES, MAX_VIDEO_UPLOADS_PER_DAY, MIN_VIDEO_SIZE_BYTES } from '@/lib/video-upload'

const MAX_THUMBNAIL_SIZE = 5 * 1024 * 1024
const CHUNK_SIZE_BYTES = 6 * 1024 * 1024

type UploadPhase = 'preparing' | 'video' | 'thumbnail' | 'thumbnail-upload' | 'publishing' | 'complete'
type UploadTicket = { path: string; token: string }
type QueuedVideo = { id: string; file: File; title: string }
type UploadPreparation = { id: string; video: UploadTicket; thumbnail: UploadTicket }
type UploadBatchPreparation = { endpoint: string; uploads: UploadPreparation[] }
type UploadFormat = 'standard' | 'short'

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${Math.round(bytes)} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function titleFromVideo(file: File) {
  const title = file.name.replace(/\.[^.]+$/, '').replace(/[._-]+/g, ' ').trim()
  return (title || 'Untitled video').slice(0, 120)
}

function sameVideoFile(left: File, right: File) {
  return left.name === right.name && left.size === right.size && left.lastModified === right.lastModified
}

function batchProgress(index: number, fraction: number, total: number) {
  return Math.round(((index + Math.min(1, Math.max(0, fraction))) / total) * 100)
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
  const [videoFiles, setVideoFiles] = useState<QueuedVideo[]>([])
  const [uploadFormat, setUploadFormat] = useState<UploadFormat>('standard')
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [phase, setPhase] = useState<UploadPhase>('preparing')
  const [activeUpload, setActiveUpload] = useState({ index: 1, total: 1 })
  const [transfer, setTransfer] = useState({ loaded: 0, total: 0 })
  const [error, setError] = useState('')
  const phaseLabel: Record<UploadPhase, string> = {
    preparing: 'Preparing secure uploads',
    video: 'Uploading video',
    thumbnail: 'Creating cover image',
    'thumbnail-upload': 'Uploading cover image',
    publishing: 'Publishing to cursory.click',
    complete: 'Batch published successfully',
  }
  const videoComplete = ['thumbnail', 'thumbnail-upload', 'publishing', 'complete'].includes(phase)
  const coverComplete = ['publishing', 'complete'].includes(phase)
  const coverActive = phase === 'thumbnail' || phase === 'thumbnail-upload'

  function addVideos(files: FileList | null) {
    if (!files?.length) return
    const incoming = Array.from(files)
    const invalid = incoming.find((file) => !['video/mp4', 'video/webm'].includes(file.type) || file.size < MIN_VIDEO_SIZE_BYTES || file.size > MAX_VIDEO_SIZE_BYTES)
    if (invalid) {
      setError(`“${invalid.name}” must be an MP4 or WebM video between 2 MB and 50 MB.`)
      return
    }

    const additions = incoming.filter((file, index) => (
      !videoFiles.some((queued) => sameVideoFile(queued.file, file))
      && incoming.findIndex((candidate) => sameVideoFile(candidate, file)) === index
    ))
    if (videoFiles.length + additions.length > MAX_VIDEO_UPLOADS_PER_DAY) {
      setError(`You can queue up to ${MAX_VIDEO_UPLOADS_PER_DAY} videos in one batch.`)
      return
    }
    if (!additions.length) return

    setVideoFiles([...videoFiles, ...additions.map((file) => ({ id: crypto.randomUUID(), file, title: titleFromVideo(file) }))])
    setError('')
  }

  function updateVideoTitle(id: string, title: string) {
    setVideoFiles((current) => current.map((item) => item.id === id ? { ...item, title } : item))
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
    const selectedVideos = videoFiles
    const suppliedThumbnail = thumbnailFile
    const description = String(form.get('description') ?? '')
    const category = String(form.get('category') ?? '')

    if (!selectedVideos.length) {
      setError('Choose at least one video to upload.')
      return
    }
    if (selectedVideos.length > MAX_VIDEO_UPLOADS_PER_DAY) {
      setError(`You can upload up to ${MAX_VIDEO_UPLOADS_PER_DAY} videos in one batch.`)
      return
    }
    const invalidVideo = selectedVideos.find(({ file, title }) => (
      !['video/mp4', 'video/webm'].includes(file.type)
      || file.size < MIN_VIDEO_SIZE_BYTES
      || file.size > MAX_VIDEO_SIZE_BYTES
      || !title.trim()
      || title.length > 120
    ))
    if (invalidVideo) {
      setError(invalidVideo.title.trim() && invalidVideo.title.length <= 120
        ? `“${invalidVideo.file.name}” must be an MP4 or WebM video between 2 MB and 50 MB.`
        : 'Every video needs a title of 1–120 characters.')
      return
    }
    if (description.length > 2000 || !category) {
      setError('Add a valid description and choose a category for this batch.')
      return
    }
    if (suppliedThumbnail && (suppliedThumbnail.type !== 'image/jpeg' || suppliedThumbnail.size > MAX_THUMBNAIL_SIZE)) {
      setError('Choose a JPEG thumbnail up to 5 MB.')
      return
    }

    setBusy(true)
    setProgress(0)
    setPhase('preparing')
    setActiveUpload({ index: 1, total: selectedVideos.length })
    setTransfer({ loaded: 0, total: selectedVideos[0].file.size })

    let preparations: UploadPreparation[] = []
    let uncertainPublishId: string | null = null
    let cleanupFailed = false
    const publishedIds = new Set<string>()

    try {
      const create = await fetch('/api/videos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          videos: selectedVideos.map(({ file, title }) => ({ title: title.trim(), mimeType: file.type, fileSize: file.size })),
          description,
          category,
          isShort: uploadFormat === 'short',
        }),
      })
      const result = await create.json().catch(() => null) as UploadBatchPreparation | { error?: string } | null
      if (!create.ok || !result || !('uploads' in result) || !Array.isArray(result.uploads) || result.uploads.length !== selectedVideos.length || typeof result.endpoint !== 'string') {
        const message = result && 'error' in result && result.error ? result.error : 'Could not prepare your uploads. Please try again.'
        throw new Error(message)
      }
      preparations = result.uploads

      for (let index = 0; index < preparations.length; index += 1) {
        const preparation = preparations[index]
        const file = selectedVideos[index].file
        setActiveUpload({ index: index + 1, total: preparations.length })
        setPhase('video')
        setTransfer({ loaded: 0, total: file.size })
        await uploadResumable(file, result.endpoint, preparation.video, (loaded, total) => {
          const ratio = Math.min(1, Math.max(0, total > 0 ? loaded / total : 0))
          setTransfer({ loaded, total: total || file.size })
          setProgress((current) => Math.max(current, batchProgress(index, ratio * 0.82, preparations.length)))
        })

        setPhase('thumbnail')
        setProgress((current) => Math.max(current, batchProgress(index, 0.84, preparations.length)))
        const thumbnail = suppliedThumbnail ?? await generateThumbnail(file)
        setPhase('thumbnail-upload')
        setTransfer({ loaded: 0, total: thumbnail.size })
        await uploadResumable(thumbnail, result.endpoint, preparation.thumbnail, (loaded, total) => {
          const ratio = Math.min(1, Math.max(0, total > 0 ? loaded / total : 0))
          setTransfer({ loaded, total: total || thumbnail.size })
          setProgress((current) => Math.max(current, batchProgress(index, 0.84 + ratio * 0.13, preparations.length)))
        })

        setPhase('publishing')
        setProgress((current) => Math.max(current, batchProgress(index, 0.98, preparations.length)))
        uncertainPublishId = preparation.id
        const publish = await fetch(`/api/videos/${preparation.id}/publish`, { method: 'POST' })
        uncertainPublishId = null
        if (!publish.ok) {
          const publishResult = await publish.json().catch(() => null) as { error?: string } | null
          throw new Error(publishResult?.error || `Could not publish “${selectedVideos[index].title}”.`)
        }

        publishedIds.add(preparation.id)
        setProgress((current) => Math.max(current, batchProgress(index, 1, preparations.length)))
      }

      setPhase('complete')
      setProgress(100)
      await new Promise((resolve) => setTimeout(resolve, 900))
      router.push(`/?published=${encodeURIComponent(preparations[0].id)}`)
    } catch (cause) {
      for (const preparation of preparations) {
        if (publishedIds.has(preparation.id) || uncertainPublishId === preparation.id) continue
        try { await cleanupDraft(preparation.id) } catch { cleanupFailed = true }
      }
      const message = cause instanceof Error ? cause.message : 'Upload failed. Please try again.'
      const partialMessage = publishedIds.size ? `${publishedIds.size} of ${selectedVideos.length} videos were published before the batch stopped. ` : ''
      const uncertainMessage = uncertainPublishId ? ' One video’s publish status could not be confirmed; check the library before retrying.' : ''
      const cleanupMessage = cleanupFailed ? ' Some temporary drafts could not be removed.' : ''
      setError(`${partialMessage}${message}${uncertainMessage}${cleanupMessage}`)
      setProgress(Math.round((publishedIds.size / selectedVideos.length) * 100))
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
            <h2 id="upload-media-heading">Start with the footage</h2>
            <p>Choose your format, add a clip, then shape the details before it goes live.</p>
          </div>
          <span className="upload-shield"><ShieldCheck aria-hidden="true" size={17} /> Private</span>
        </div>

        <fieldset className="upload-format-picker">
          <legend>Choose a format</legend>
          <label className={uploadFormat === 'standard' ? 'upload-format-option selected' : 'upload-format-option'}>
            <input type="radio" name="upload-format" value="standard" checked={uploadFormat === 'standard'} onChange={() => setUploadFormat('standard')} />
            <span><FileVideo2 aria-hidden="true" size={18} /><strong>Standard video</strong><small>For the main video library</small></span>
          </label>
          <label className={uploadFormat === 'short' ? 'upload-format-option selected' : 'upload-format-option'}>
            <input type="radio" name="upload-format" value="short" checked={uploadFormat === 'short'} onChange={() => setUploadFormat('short')} />
            <span><Play aria-hidden="true" size={18} /><strong>Short</strong><small>Portrait-first quick stories</small></span>
          </label>
        </fieldset>

        <div className={`upload-dropzone${videoFiles.length ? ' upload-dropzone-ready' : ''}`} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); addVideos(event.dataTransfer.files) }}>
          <input ref={videoInput} id="video-file" className="sr-only" type="file" multiple accept="video/mp4,video/webm" onChange={(event) => { addVideos(event.target.files); event.target.value = '' }} aria-describedby="video-file-help" />
          <div className="upload-drop-icon"><UploadCloud aria-hidden="true" size={23} /></div>
          {videoFiles.length ? (
            <>
              <div className="upload-drop-copy"><strong>{videoFiles.length} {videoFiles.length === 1 ? (uploadFormat === 'short' ? 'Short' : 'video') : (uploadFormat === 'short' ? 'Shorts' : 'videos')} queued</strong><span>Drop more clips or add them from your device.</span></div>
              <div className="upload-file-queue" role="list" aria-label="Videos queued for upload">
                {videoFiles.map(({ id, file, title }) => (
                  <div className="upload-picked-file upload-queue-item" role="listitem" key={id}>
                    <span className="upload-queue-symbol"><FileVideo2 aria-hidden="true" size={17} /></span>
                    <div className="upload-picked-copy">
                      <strong title={file.name}>{file.name}</strong>
                      <span>{formatFileSize(file.size)} · {file.type === 'video/webm' ? 'WebM video' : 'MP4 video'}</span>
                      <label className="upload-queue-title" htmlFor={`video-title-${id}`}>Title<input id={`video-title-${id}`} value={title} onChange={(event) => updateVideoTitle(id, event.target.value)} maxLength={120} required /></label>
                    </div>
                    <button className="upload-remove-file" type="button" aria-label={`Remove ${file.name}`} onClick={() => setVideoFiles((current) => current.filter((item) => item.id !== id))}><X aria-hidden="true" size={17} /></button>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="upload-drop-copy"><strong>{uploadFormat === 'short' ? 'Drop a Short here' : 'Drop videos here'}</strong><span>or choose clips from your device</span></div>
          )}
          <label className="upload-file-button" htmlFor="video-file">{videoFiles.length ? 'Add more videos' : 'Choose videos'}</label>
          <small id="video-file-help">MP4 or WebM · 2 MB–50 MB each · up to 20 per batch · resumable upload</small>
        </div>

        <div className="thumbnail-upload-row">
          <div className="thumbnail-copy">
            <span className="thumbnail-icon"><ImagePlus aria-hidden="true" size={19} /></span>
            <div><strong>Cover image</strong><small>{thumbnailFile ? `${thumbnailFile.name} · ${formatFileSize(thumbnailFile.size)} · used for each video` : 'Add one JPEG for the batch, or select a frame from each video.'}</small></div>
          </div>
          <input ref={thumbnailInput} id="thumbnail-file" className="sr-only" type="file" accept="image/jpeg" onChange={(event) => selectThumbnail(event.target.files?.[0])} aria-describedby="thumbnail-file-help" />
          <label className="thumbnail-file-button" htmlFor="thumbnail-file">{thumbnailFile ? 'Replace' : 'Add JPEG'}</label>
          {thumbnailFile && <button className="upload-remove-file" type="button" aria-label="Remove cover image" onClick={() => { setThumbnailFile(null); if (thumbnailInput.current) thumbnailInput.current.value = '' }}><X aria-hidden="true" size={17} /></button>}
          <small id="thumbnail-file-help" className="sr-only">Optional JPEG image up to 5 MB, reused for every video in this batch.</small>
        </div>
      </section>

      <section className="upload-card upload-details-card" aria-labelledby="upload-details-heading">
        <div className="upload-card-heading">
          <div>
            <span className="section-kicker">STORY DETAILS</span>
            <h2 id="upload-details-heading">Give it a frame</h2>
            <p>Each clip has its own title; description and category apply to the whole batch.</p>
          </div>
          <span className="upload-owner">Adding as <strong>{name}</strong></span>
        </div>

        <div className="upload-fields">
          <label className="upload-field">Description<textarea name="description" maxLength={2000} rows={4} placeholder="What should viewers know?" /></label>
          <label className="upload-field">Category<select name="category" defaultValue={categories[0] ?? ''} required disabled={!categories.length}>{categories.length ? categories.map((category) => <option key={category} value={category}>{category}</option>) : <option value="">No categories available</option>}</select></label>
        </div>

        {busy && (
          <div className="upload-transfer" aria-live="polite">
            <div className="upload-transfer-heading"><span>{phaseLabel[phase]}{activeUpload.total > 1 ? ` · ${activeUpload.index} of ${activeUpload.total}` : ''}</span><strong>{progress}%</strong></div>
            <progress aria-label={`Batch upload progress for ${activeUpload.total} videos`} max={100} value={progress} />
            {(phase === 'video' || phase === 'thumbnail-upload') && transfer.total > 0 && <small>{formatFileSize(transfer.loaded)} of {formatFileSize(transfer.total)} transferred for video {activeUpload.index}</small>}
            <div className="upload-step-status">
              <span className={videoComplete ? 'is-complete' : phase === 'video' ? 'is-active' : ''}>{videoComplete ? <Check aria-hidden="true" size={14} /> : <FileVideo2 aria-hidden="true" size={14} />} Video</span>
              <span className={coverComplete ? 'is-complete' : coverActive ? 'is-active' : ''}>{coverComplete ? <Check aria-hidden="true" size={14} /> : <ImagePlus aria-hidden="true" size={14} />} Cover</span>
              <span className={phase === 'complete' ? 'is-complete' : phase === 'publishing' ? 'is-active' : ''}>{phase === 'complete' ? <Check aria-hidden="true" size={14} /> : phase === 'publishing' ? <LoaderCircle aria-hidden="true" size={14} className="upload-spinner" /> : <ArrowUpRight aria-hidden="true" size={14} />} Publish</span>
            </div>
          </div>
        )}

        {error && <p role="alert" className="form-error upload-error">{error}</p>}
        <div className="upload-submit-row">
          <p><ShieldCheck aria-hidden="true" size={15} /> Uploads are private until they’re published.</p>
          <button className="upload-publish-button" disabled={busy || !categories.length || !videoFiles.length}>{busy ? <><LoaderCircle aria-hidden="true" size={17} className="upload-spinner" /> Uploading {activeUpload.index} of {activeUpload.total}</> : <>Upload and publish{videoFiles.length > 1 ? ` ${videoFiles.length} videos` : ''} <ArrowUpRight aria-hidden="true" size={17} /></>}</button>
        </div>
      </section>
    </form>
  )
}
