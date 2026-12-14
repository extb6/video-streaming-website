import { UploadForm } from '@/components/upload-form'
import { isVideoAdmin } from '@/lib/access'
import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'

export default async function AdminPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')
  if (!(await isVideoAdmin(session.user.id))) redirect('/upload')

  return (
    <main className="standalone">
      <a className="back-link" href="/">← Back to discover</a>
      <UploadForm name={session.user.name} />
    </main>
  )
}
