import 'server-only'
import { auth } from '@/lib/auth'
import { isVideoAdmin } from '@/lib/access'

export async function getAdminUser(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user || !(await isVideoAdmin(session.user.id))) return null
  return session.user
}
