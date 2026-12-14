import type { ReactNode } from 'react'
import { headers } from 'next/headers'
import { AuthForm } from '@/components/auth-form'
import { AccountShell } from '@/components/account-shell'
import { auth } from '@/lib/auth'

export default async function AccountLayout({ children }: { children: ReactNode }) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) return <main className="standalone account-sign-in"><a className="back-link" href="/">Back to Frame</a><AuthForm redirectTo="/account" /></main>
  return <AccountShell name={session.user.name} email={session.user.email}>{children}</AccountShell>
}
