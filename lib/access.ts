import 'server-only'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { eq } from 'drizzle-orm'
import { videoAdmins } from '@/lib/admin-schema'

export async function isVideoAdmin(userId: string) {
  try {
    const [admin] = await db.select({ userId: videoAdmins.userId }).from(videoAdmins).where(eq(videoAdmins.userId, userId)).limit(1)
    return Boolean(admin)
  } catch (error) {
    console.error('Could not check video administrator permissions', error)
    return false
  }
}

export async function authorizeUserMutation(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user) return null
  const origin = request.headers.get('origin')
  const context = await auth.$context
  if (!origin || !context.trustedOrigins.includes(origin)) return null
  return session.user
}

export async function authorizeMutation(request: Request) {
  const user = await authorizeUserMutation(request)
  if (!user || !(await isVideoAdmin(user.id))) return null
  return user
}
