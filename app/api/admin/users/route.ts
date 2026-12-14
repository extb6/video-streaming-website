import { desc, inArray } from 'drizzle-orm'
import { getAdminUser } from '@/lib/admin-auth'
import { db } from '@/lib/db'
import { authUsers, videoAdmins } from '@/lib/admin-schema'

export async function GET(request: Request) {
  if (!(await getAdminUser(request))) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const users = await db.select({ id: authUsers.id, name: authUsers.name, email: authUsers.email, emailVerified: authUsers.emailVerified, createdAt: authUsers.createdAt }).from(authUsers).orderBy(desc(authUsers.createdAt)).limit(200)
  const userIds = users.map((user) => user.id)
  const admins = userIds.length ? await db.select({ userId: videoAdmins.userId }).from(videoAdmins).where(inArray(videoAdmins.userId, userIds)) : []
  const adminIds = new Set(admins.map(({ userId }) => userId))
  return Response.json({ users: users.map((user) => ({ ...user, isAdmin: adminIds.has(user.id), createdAt: user.createdAt.toISOString() })) }, { headers: { 'Cache-Control': 'no-store' } })
}
