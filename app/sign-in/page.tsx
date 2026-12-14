import { AuthForm } from '@/components/auth-form'
import { isVideoAdmin } from '@/lib/access'
import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ mode?: string; redirectTo?: string }> }) {
  const { mode, redirectTo: requestedRedirect } = await searchParams
  const redirectTo = requestedRedirect?.startsWith('/') && !requestedRedirect.startsWith('//') ? requestedRedirect : '/'
  let session: Awaited<ReturnType<typeof auth.api.getSession>> = null
  try {
    session = await auth.api.getSession({ headers: await headers() })
  } catch (error) {
    console.error('Could not check current session', error)
  }
  if (session?.user) redirect(await isVideoAdmin(session.user.id) ? '/admin' : redirectTo)
  return <main className="standalone"><a className="back-link" href="/">← Back to discover</a><AuthForm initialSignup={mode === 'signup'} redirectTo={redirectTo} /></main>
}
