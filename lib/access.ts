import 'server-only'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { eq } from 'drizzle-orm'
import { authUsers, videoAdmins, videoMemberStatus, videoPublishers } from '@/lib/admin-schema'

export async function isUserSuspended(userId: string) {
  try {
    const [record] = await db.select({ status: videoMemberStatus.status }).from(videoMemberStatus).where(eq(videoMemberStatus.userId, userId)).limit(1)
    return record?.status === 'suspended'
  } catch (error) {
    console.error('Could not check member status', error)
    return true
  }
}

export async function getActiveUserFromHeaders(headers: Headers) {
  const session = await auth.api.getSession({ headers })
  if (!session?.user || await isUserSuspended(session.user.id)) return null
  return session.user
}

export async function getActiveUser(request: Request) {
  return getActiveUserFromHeaders(request.headers)
}

export async function isVideoAdmin(userId: string) {
  try {
    if (await isUserSuspended(userId)) return false
    const [admin] = await db.select({ userId: videoAdmins.userId }).from(videoAdmins).where(eq(videoAdmins.userId, userId)).limit(1)
    if (admin) await db.update(authUsers).set({ role: 'admin' }).where(eq(authUsers.id, userId))
    return Boolean(admin)
  } catch (error) {
    console.error('Could not check video administrator permissions', error)
    return false
  }
}

export async function isVideoPublisher(userId: string) {
  try {
    if (await isUserSuspended(userId)) return false
    const [publisher] = await db.select({ userId: videoPublishers.userId }).from(videoPublishers).where(eq(videoPublishers.userId, userId)).limit(1)
    return Boolean(publisher)
  } catch (error) {
    console.error('Could not check publisher permissions', error)
    return false
  }
}

export async function authorizeUserMutation(request: Request) {
  const user = await getActiveUser(request)
  if (!user) return null
  const origin = request.headers.get('origin')
  const context = await auth.$context
  if (!origin || !context.trustedOrigins.includes(origin)) return null
  return user
}

export async function authorizeMutation(request: Request) {
  const user = await authorizeUserMutation(request)
  if (!user || !(await isVideoAdmin(user.id))) return null
  return user
}
