import { AuthForm } from '@/components/auth-form'
import { isVideoAdmin } from '@/lib/access'
import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  const [{ mode }, session] = await Promise.all([
    searchParams,
    auth.api.getSession({ headers: await headers() }),
  ])
  if (session?.user) redirect(await isVideoAdmin(session.user.id) ? '/admin' : '/upload')
  return <main className="standalone"><a className="back-link" href="/">← Back to discover</a><AuthForm initialSignup={mode === 'signup'} /></main>
}
