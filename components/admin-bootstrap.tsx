'use client'

import { useState } from 'react'

export function AdminBootstrap() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function completeSetup() {
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/admin/bootstrap', { method: 'POST' })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not complete first-admin setup.')
      window.location.assign('/admin')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not complete first-admin setup.')
      setBusy(false)
    }
  }

  return <div className="creator-form">
    {error && <p className="form-error" role="alert">{error}</p>}
    <button className="form-submit" type="button" onClick={() => void completeSetup()} disabled={busy}>
      {busy ? 'Setting up administrator…' : 'Complete one-time setup'}
    </button>
  </div>
}
