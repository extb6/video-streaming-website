'use client'

import { useState } from 'react'
import { authClient } from '@/lib/auth-client'

export function PasswordResetForm({ token, invalidToken = false }: { token: string | null; invalidToken?: boolean }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [completed, setCompleted] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setBusy(true)

    try {
      if (!token) {
        const result = await authClient.requestPasswordReset({
          email,
          redirectTo: `${window.location.origin}/reset-password`,
        })
        if (result.error) {
          setError('We could not start the reset request. Please try again later.')
          return
        }
        setSent(true)
        return
      }

      if (password !== confirmation) {
        setError('The passwords do not match.')
        return
      }

      const result = await authClient.resetPassword({ newPassword: password, token })
      if (result.error) {
        setError('This reset link is invalid or expired. Request a new one and try again.')
        return
      }

      setCompleted(true)
    } catch {
      setError(token
        ? 'This reset link could not be used. Request a new one and try again.'
        : 'We could not start the reset request. Please try again later.')
    } finally {
      setBusy(false)
    }
  }

  return <section className="form-card">
    <span className="section-kicker">ACCOUNT RECOVERY</span>
    <h1>{completed ? 'Password updated.' : token ? 'Choose a new password.' : 'Reset your password.'}</h1>
    <p>{completed
      ? 'Your password has been changed and other active sessions have been signed out.'
      : token
        ? 'Choose a new password for your account. The reset link can only be used once.'
          : sent
          ? 'If an account matches that email, a password reset link is on its way. Check your inbox.'
          : invalidToken
            ? 'This reset link is invalid or expired. Request a new one below.'
            : 'Enter your account email and we will send you a secure reset link.'}</p>

    {!sent && !completed && <form onSubmit={submit} className="creator-form">
      {token ? <>
        <label htmlFor="new-password">New password<input id="new-password" type="password" required minLength={8} maxLength={128} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} /></label>
        <label htmlFor="confirm-password">Confirm new password<input id="confirm-password" type="password" required minLength={8} maxLength={128} autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} /></label>
      </> : <label htmlFor="recovery-email">Email<input id="recovery-email" type="email" required maxLength={254} autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label>}
      {error && <p role="alert" className="form-error">{error}</p>}
      <button className="form-submit" disabled={busy}>{busy ? 'Please wait…' : token ? 'Update password' : 'Send reset link'}</button>
    </form>}

    {error && (sent || completed) && <p role="alert" className="form-error">{error}</p>}
    {sent && <p role="status" className="sr-only">If an account matches that email, a password reset link is on its way.</p>}
    {completed ? <a className="text-button" href="/sign-in">Return to sign in</a> : <a className="text-button" href="/admin">Return to administrator sign in</a>}
  </section>
}
