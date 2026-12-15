import type { ReactNode } from 'react'
import { headers } from 'next/headers'
import { AuthForm } from '@/components/auth-form'
import { AccountShell } from '@/components/account-shell'
import { auth } from '@/lib/auth'
import { isUserSuspended, isVideoPublisher } from '@/lib/access'
import { SignOutButton } from '@/components/sign-out-button'
import { getSiteSettings } from '@/lib/site-settings'
import { getPublishedAnnouncements } from '@/lib/announcements'
import { getSubscriptionState } from '@/lib/monetization'

export default async function AccountLayout({ children }: { children: ReactNode }) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) return <main className="standalone account-sign-in"><a className="back-link" href="/">Back to cursory.click</a><AuthForm redirectTo="/account" /></main>
  if (await isUserSuspended(session.user.id)) return <main className="standalone"><p className="admin-alert" role="alert">This account is suspended. Contact the site administrator for assistance.</p><SignOutButton /></main>
  const [settings, announcements, subscription, isPublisher] = await Promise.all([getSiteSettings(), getPublishedAnnouncements(), getSubscriptionState(session.user.id), isVideoPublisher(session.user.id)])
  return <AccountShell name={session.user.name} email={session.user.email} imageUrl={session.user.image ?? null} announcements={announcements} projectName={settings.projectName} logoUrl={settings.logoUrl} isPublisher={isPublisher} isPremium={subscription.status === 'active'}>{children}</AccountShell>
}
