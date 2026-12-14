import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { AdminUsers } from '@/components/admin-users'
import { auth } from '@/lib/auth'

export default async function AdminUsersPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/admin')
  return <AdminUsers currentUserId={session.user.id} />
}
