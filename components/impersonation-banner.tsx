'use client'

import { useState } from 'react'
import { authClient } from '@/lib/auth-client'

export function ImpersonationBanner() {
  const { data } = authClient.useSession()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  if (!data?.session?.impersonatedBy) return null

  async function stopImpersonating() {
    setBusy(true)
    setError('')
    const result = await authClient.admin.stopImpersonating()
    if (result.error) {
      setError('Could not return to the administrator account. Please try again.')
      setBusy(false)
      return
    }
    window.location.assign('/admin/users')
  }

  return <div className="impersonation-banner" role="status">
    <span>You are viewing cursory.click as another member.</span>
    <button type="button" onClick={() => void stopImpersonating()} disabled={busy}>{busy ? 'Returning…' : 'Return to administrator'}</button>
    {error && <span className="sr-only" role="alert">{error}</span>}
  </div>
}
