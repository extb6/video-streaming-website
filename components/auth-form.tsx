'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { authClient } from '@/lib/auth-client'

export function AuthForm({ initialSignup = false, adminMode = false, redirectTo = '/', signupOnly = false }: { initialSignup?: boolean; adminMode?: boolean; redirectTo?: string; signupOnly?: boolean }) {
  const [signup, setSignup] = useState((initialSignup || signupOnly) && !adminMode)
  const [verifiedAwaitingSignIn, setVerifiedAwaitingSignIn] = useState(false)
  const isSignup = !adminMode && ((signupOnly && !verifiedAwaitingSignIn) || signup)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [otp, setOtp] = useState('')
  const [verificationPending, setVerificationPending] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const router = useRouter()

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setMessage('')
    setBusy(true)
    try {
      if (verificationPending) {
        const result = await authClient.emailOtp.verifyEmail({ email, otp })
        if (result.error) {
          setError('That code could not be verified. Check the code or request a new one.')
          return
        }
        const signInResult = await authClient.signIn.email({ email, password })
        if (signInResult.error) {
          setVerificationPending(false)
          setVerifiedAwaitingSignIn(true)
          setSignup(false)
          setMessage('Email verified. Sign in to continue.')
          return
        }
        router.push(redirectTo)
        router.refresh()
        return
      }
      if (isSignup) {
        const result = await authClient.signUp.email({ name, email, password })
        if (result.error) {
          setError('Could not create your account. Please check your details and try again.')
          return
        }
        setVerificationPending(true)
        setMessage('A six-digit verification code has been sent to your email address.')
        return
      }
      const result = await authClient.signIn.email({ email, password })
      if (result.error) {
        setError('Could not sign in. Please check your details and try again.')
        return
      }
      router.push(adminMode ? '/admin' : redirectTo)
      router.refresh()
    } catch {
      setError('Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  async function resendCode() {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const result = await authClient.emailOtp.sendVerificationOtp({ email, type: 'email-verification' })
      if (result.error) throw new Error('Could not send another code.')
      setMessage('A new verification code has been sent.')
    } catch {
      setError('Could not send another code. Please try again later.')
    } finally {
      setBusy(false)
    }
  }

  return <div className="form-card">
    <span className="section-kicker">{adminMode ? 'ADMIN ACCESS' : 'CURSORY.CLICK ACCOUNT'}</span>
    <h1>{verificationPending ? 'Check your email.' : adminMode ? 'Administrator sign in.' : isSignup ? 'Start sharing stories.' : 'Welcome back.'}</h1>
    {!signupOnly && <p>{verificationPending ? `Enter the six-digit code sent to ${email} to finish creating your account.` : adminMode ? 'Sign in with an administrator account to manage your video library and members.' : isSignup ? 'Create an account to join cursory.click. Video uploads are reserved for administrators.' : 'Sign in to your cursory.click account.'}</p>}
    <form onSubmit={submit} className="creator-form">
      {verificationPending ? <label htmlFor="verification-code">Verification code<input id="verification-code" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" minLength={6} maxLength={6} required value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))} /></label> : <>
        {isSignup && <label>Name<input required maxLength={100} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} /> </label>}
        <label>Email<input type="email" required maxLength={254} autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label>
        <label>Password<input type="password" required minLength={8} maxLength={128} autoComplete={isSignup ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} /></label>
      </>}
      {message && <p role="status" className="admin-success">{message}</p>}
      {error && <p role="alert" className="form-error">{error}</p>}
      <button className="form-submit" disabled={busy}>{busy ? 'Please wait…' : verificationPending ? 'Verify email' : isSignup ? 'Create account' : adminMode ? 'Admin sign in' : 'Sign in'}</button>
    </form>
    {verificationPending ? <div className="auth-verification-actions"><button type="button" className="text-button" onClick={() => void resendCode()} disabled={busy}>Resend code</button><button type="button" className="text-button" onClick={() => { setVerificationPending(false); setOtp(''); setError(''); setMessage('') }}>Use another email</button></div> : <div className="auth-footer">{!adminMode && (signupOnly ? <a className="text-button" href="/sign-in">Already have an account? Sign in</a> : isSignup ? <button className="text-button" type="button" onClick={() => { setSignup(false); setError('') }}>Already have an account? Sign in</button> : <a className="text-button" href="/register">New to cursory.click? Create an account</a>)}{!isSignup && <a className="text-button" href="/reset-password">Forgot password?</a>}</div>}
  </div>
}
