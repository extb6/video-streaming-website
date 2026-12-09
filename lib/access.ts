import 'server-only'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { eq } from 'drizzle-orm'
import { pgTable, text } from 'drizzle-orm/pg-core'

const videoAdmins = pgTable('video_admins', { userId: text('user_id').primaryKey() })

export async function isVideoAdmin(userId: string) {
  try {
    const [admin] = await db.select({ userId: videoAdmins.userId }).from(videoAdmins).where(eq(videoAdmins.userId, userId)).limit(1)
    return Boolean(admin)
  } catch (error) {
    console.error('Could not check video administrator permissions', error)
    return false
  }
}

export async function authorizeMutation(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user) return null
  const origin = request.headers.get('origin')
  const context = await auth.$context
  if (!origin || !context.trustedOrigins.includes(origin)) return null
  if (!(await isVideoAdmin(session.user.id))) return null
  return session.user
}
