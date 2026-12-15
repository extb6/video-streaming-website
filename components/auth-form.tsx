'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { authClient } from '@/lib/auth-client'

export function AuthForm({ initialSignup = false, adminMode = false, redirectTo = '/', signupOnly = false }: { initialSignup?: boolean; adminMode?: boolean; redirectTo?: string; signupOnly?: boolean }) {
  const [signup, setSignup] = useState((initialSignup || signupOnly) && !adminMode)
  const isSignup = !adminMode && (signupOnly || signup)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const router = useRouter()
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setBusy(true)
    try {
      const result = isSignup ? await authClient.signUp.email({ name, email, password }) : await authClient.signIn.email({ email, password })
      if (result.error) { setError(isSignup ? 'Could not create your account. Please check your details and try again.' : 'Could not sign in. Please check your details and try again.'); return }
      router.push(adminMode ? '/admin' : redirectTo); router.refresh()
    } catch { setError('Something went wrong. Please try again.') } finally { setBusy(false) }
  }
  return <div className="form-card"><span className="section-kicker">{adminMode ? 'ADMIN ACCESS' : 'CURSORY.CLICK ACCOUNT'}</span><h1>{adminMode ? 'Administrator sign in.' : isSignup ? 'Start sharing stories.' : 'Welcome back.'}</h1><p>{adminMode ? 'Sign in with an administrator account to manage your video library and members.' : isSignup ? 'Create an account to join cursory.click. Video uploads are reserved for administrators.' : 'Sign in to your cursory.click account.'}</p><form onSubmit={submit} className="creator-form">{isSignup && <label>Name<input required maxLength={100} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} /></label>}<label>Email<input type="email" required maxLength={254} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label><label>Password<input type="password" required minLength={8} maxLength={128} autoComplete={isSignup ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} /></label>{error && <p role="alert" className="form-error">{error}</p>}<button className="form-submit" disabled={busy}>{busy ? 'Please wait…' : isSignup ? 'Create account' : adminMode ? 'Admin sign in' : 'Sign in'}</button></form>{!adminMode && (signupOnly ? <a className="text-button" href="/sign-in">Already have an account? Sign in</a> : isSignup ? <button className="text-button" onClick={() => { setSignup(false); setError('') }}>Already have an account? Sign in</button> : <a className="text-button" href="/register">New to cursory.click? Create an account</a>)}</div>
}
