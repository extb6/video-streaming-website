import 'server-only'
import { getActiveUser, isVideoAdmin } from '@/lib/access'

export async function getAdminUser(request: Request) {
  const user = await getActiveUser(request)
  if (!user || !(await isVideoAdmin(user.id))) return null
  return user
}
