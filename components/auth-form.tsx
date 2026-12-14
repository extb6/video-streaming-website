'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { authClient } from '@/lib/auth-client'

export function AuthForm({ initialSignup = false }: { initialSignup?: boolean }) {
  const [signup, setSignup] = useState(initialSignup)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const router = useRouter()
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setBusy(true)
    try {
      const result = signup ? await authClient.signUp.email({ name, email, password }) : await authClient.signIn.email({ email, password })
      if (result.error) { setError('Could not sign in. Please check your details and try again.'); return }
      router.push('/admin'); router.refresh()
    } catch { setError('Something went wrong. Please try again.') } finally { setBusy(false) }
  }
  return <div className="form-card"><span className="section-kicker">CREATOR SPACE</span><h1>{signup ? 'Start sharing stories.' : 'Welcome back.'}</h1><p>{signup ? 'Create an account. Uploading requires administrator access.' : 'Sign in to your account. Uploading is reserved for administrators.'}</p><form onSubmit={submit} className="creator-form">{signup && <label>Name<input required maxLength={100} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} /></label>}<label>Email<input type="email" required maxLength={254} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label><label>Password<input type="password" required minLength={8} maxLength={128} autoComplete={signup ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} /></label>{error && <p role="alert" className="form-error">{error}</p>}<button className="form-submit" disabled={busy}>{busy ? 'Please wait…' : signup ? 'Create account' : 'Sign in'}</button></form><button className="text-button" onClick={() => { setSignup(!signup); setError('') }}>{signup ? 'Already have an account? Sign in' : 'New to Frame? Create an account'}</button></div>
}
