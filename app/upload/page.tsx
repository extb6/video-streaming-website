import { UploadForm } from '@/components/upload-form'
import { isVideoAdmin, isVideoPublisher } from '@/lib/access'
import { getVideoCategories } from '@/lib/videos'
import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'

export default async function UploadPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')
  if (await isVideoAdmin(session.user.id)) redirect('/admin/upload')
  if (!(await isVideoPublisher(session.user.id))) redirect('/account/creator')
  const categories = await getVideoCategories()
  return <div className="admin-page admin-upload-page"><div className="admin-page-heading"><div><span className="section-kicker">CREATOR STUDIO</span><h1>Upload a story</h1><p>Choose a format, add your footage, and prepare it for cursory.click.</p></div><span className="upload-storage-note">PRIVATE STORAGE · 50 MB MAX PER CLIP</span></div><UploadForm name={session.user.name} categories={categories} /></div>
}
