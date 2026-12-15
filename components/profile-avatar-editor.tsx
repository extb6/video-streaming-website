'use client'

import { useRef, useState, type ChangeEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Camera, LoaderCircle } from 'lucide-react'
import { UserAvatar } from '@/components/user-avatar'

const MAX_BYTES = 5 * 1024 * 1024
const SUPPORTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])

export function ProfileAvatarEditor({ name, imageUrl }: { name: string; imageUrl: string | null }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const router = useRouter()
  const [currentImage, setCurrentImage] = useState(imageUrl)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    if (!file) return
    setMessage('')
    setError('')
    if (!SUPPORTED_TYPES.has(file.type) || file.size > MAX_BYTES || file.size === 0) {
      setError('Choose a JPEG, PNG, or WebP image up to 5 MB.')
      event.currentTarget.value = ''
      return
    }

    const formData = new FormData()
    formData.set('avatar', file)
    setBusy(true)
    try {
      const response = await fetch('/api/account/profile/avatar', { method: 'POST', body: formData })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not save your profile photo.')
      setCurrentImage(result.imageUrl)
      setMessage('Profile photo updated.')
      router.refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save your profile photo.')
    } finally {
      setBusy(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return <div className="account-avatar-editor">
    <UserAvatar imageUrl={currentImage} name={name} className="account-avatar-preview" />
    <div className="account-avatar-copy"><strong>Profile photo</strong><p>Use a square JPEG, PNG, or WebP image. Maximum size 5 MB.</p>
      <input ref={inputRef} className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" onChange={upload} aria-label="Choose a profile photo" />
      <button className="admin-secondary-button" type="button" disabled={busy} onClick={() => inputRef.current?.click()}>{busy ? <><LoaderCircle size={16} className="upload-spinner" />Uploading…</> : <><Camera size={16} />Update photo</>}</button>
      {message && <span className="admin-success" role="status">{message}</span>}{error && <span className="admin-alert" role="alert">{error}</span>}
    </div>
  </div>
}
