import type { ReactNode } from 'react'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { AuthForm } from '@/components/auth-form'
import { AdminShell } from '@/components/admin-shell'
import { isVideoAdmin } from '@/lib/access'
import { auth } from '@/lib/auth'
import { getSiteSettings } from '@/lib/site-settings'

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) return <main className="standalone admin-sign-in"><a className="back-link" href="/">Back to cursory.click</a><AuthForm adminMode /></main>
  if (!(await isVideoAdmin(session.user.id))) redirect('/')
  const settings = await getSiteSettings()
  return <AdminShell name={session.user.name} userId={session.user.id} imageUrl={session.user.image ?? null} projectName={settings.projectName} logoUrl={settings.logoUrl}>{children}</AdminShell>
}
