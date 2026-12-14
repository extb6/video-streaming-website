import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { UploadForm } from '@/components/upload-form'
import { auth } from '@/lib/auth'
import { getVideoCategories } from '@/lib/videos'

export default async function AdminUploadPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/admin')
  const categories = await getVideoCategories()
  return <div className="admin-page admin-upload-page"><div className="admin-page-heading"><div><span className="section-kicker">CATALOG</span><h1>Upload a video</h1><p>Add a new story to the Frame library.</p></div></div><UploadForm name={session.user.name} categories={categories} /></div>
}
