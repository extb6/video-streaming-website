import { headers } from 'next/headers'
import { auth } from '@/lib/auth'
import { AccountSettings } from '@/components/account-settings'

export default async function AccountSettingsPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) return null
  return <AccountSettings name={session.user.name} email={session.user.email} imageUrl={session.user.image ?? null} />
}
