import { AuthForm } from '@/components/auth-form'
import { UploadForm } from '@/components/upload-form'
import { isVideoAdmin } from '@/lib/access'
import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'

export default async function AdminPage() {
  let session: Awaited<ReturnType<typeof auth.api.getSession>> = null
  try {
    session = await auth.api.getSession({ headers: await headers() })
  } catch (error) {
    console.error('Could not check current session', error)
  }
  if (!session?.user) {
    return (
      <main className="standalone">
        <a className="back-link" href="/">← Back to discover</a>
        <AuthForm adminMode />
      </main>
    )
  }
  if (!(await isVideoAdmin(session.user.id))) redirect('/')

  return (
    <main className="standalone">
      <a className="back-link" href="/">← Back to discover</a>
      <UploadForm name={session.user.name} />
    </main>
  )
}
