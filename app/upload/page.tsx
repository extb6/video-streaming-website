import { SignOutButton, UploadForm } from '@/components/upload-form'
import { isVideoAdmin } from '@/lib/access'
import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'

export default async function UploadPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')
  if (!(await isVideoAdmin(session.user.id))) return <main className="standalone"><a className="back-link" href="/">← Back to discover</a><div className="form-card"><span className="section-kicker">ADMIN ACCESS</span><h1>Uploads are for admins.</h1><p>This account does not have permission to upload videos. Contact the site owner if you need access.</p><SignOutButton /></div></main>
  return <main className="standalone"><a className="back-link" href="/">← Back to discover</a><UploadForm name={session.user.name} /></main>
}
