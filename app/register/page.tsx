import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { AuthForm } from '@/components/auth-form'
import { isVideoAdmin } from '@/lib/access'
import { auth } from '@/lib/auth'
import { getSiteSettings } from '@/lib/site-settings'

export async function generateMetadata(): Promise<Metadata> {
  try {
    const settings = await getSiteSettings()
    return {
      title: `Create an account | ${settings.projectName}`,
      description: `Create a member account on ${settings.projectName}.`,
    }
  } catch {
    return {
      title: 'Create an account | cursory.click',
      description: 'Create a member account to get started with cursory.click.'
    }
  }
}

export default async function RegisterPage() {
  let session: Awaited<ReturnType<typeof auth.api.getSession>> = null

  try {
    session = await auth.api.getSession({ headers: await headers() })
  } catch (error) {
    console.error('Could not check current session', error)
  }

  if (session?.user) {
    redirect(await isVideoAdmin(session.user.id) ? '/admin' : '/')
  }

  return (
    <main className="standalone">
      <a className="back-link" href="/">← Back to discover</a>
      <AuthForm initialSignup signupOnly />
    </main>
  )
}
