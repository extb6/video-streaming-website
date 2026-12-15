import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { UploadForm } from '@/components/upload-form'
import { auth } from '@/lib/auth'
import { getVideoCategories } from '@/lib/videos'

export default async function AdminUploadPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/admin')
  const categories = await getVideoCategories()
  return <div className="admin-page admin-upload-page"><div className="admin-page-heading"><div><span className="section-kicker">CREATOR STUDIO</span><h1>Upload a story</h1><p>Choose a format, add your footage, and prepare it for cursory.click.</p></div><span className="upload-storage-note">PRIVATE STORAGE · 50 MB MAX PER CLIP</span></div><UploadForm name={session.user.name} categories={categories} /></div>
}
