import type { ReactNode } from 'react'
import { headers } from 'next/headers'
import { AuthForm } from '@/components/auth-form'
import { AccountShell } from '@/components/account-shell'
import { auth } from '@/lib/auth'
import { isUserSuspended } from '@/lib/access'
import { SignOutButton } from '@/components/sign-out-button'
import { getSiteSettings } from '@/lib/site-settings'

export default async function AccountLayout({ children }: { children: ReactNode }) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) return <main className="standalone account-sign-in"><a className="back-link" href="/">Back to cursory.click</a><AuthForm redirectTo="/account" /></main>
  if (await isUserSuspended(session.user.id)) return <main className="standalone"><p className="admin-alert" role="alert">This account is suspended. Contact the site administrator for assistance.</p><SignOutButton /></main>
  const settings = await getSiteSettings()
  return <AccountShell name={session.user.name} email={session.user.email} projectName={settings.projectName} logoUrl={settings.logoUrl}>{children}</AccountShell>
}
