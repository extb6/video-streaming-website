import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { auth } from '@/lib/auth'
import { AdminBootstrap } from '@/components/admin-bootstrap'

export const metadata = {
  title: 'First administrator setup | cursory.click',
  description: 'Complete the one-time setup for the first administrator account.',
}

export default async function AdminBootstrapPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in?redirectTo=/admin-bootstrap')

  return <main className="standalone">
    <a className="back-link" href="/">Back to cursory.click</a>
    <section className="form-card">
      <span className="section-kicker">ONE-TIME OWNER SETUP</span>
      <h1>Set up the first administrator</h1>
      <p>This can promote only the signed-in, verified account explicitly allowlisted for this deployment, and only if no administrator exists yet.</p>
      <p>Signed in as <strong>{session.user.email}</strong>. The account email must match <code>ADMIN_BOOTSTRAP_EMAIL</code> in the project environment.</p>
      <AdminBootstrap />
    </section>
  </main>
}
