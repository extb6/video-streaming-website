import { randomUUID } from 'node:crypto'
import { desc, inArray } from 'drizzle-orm'
import { auth } from '@/lib/auth'
import { authorizeMutation } from '@/lib/access'
import { getAdminUser } from '@/lib/admin-auth'
import { db } from '@/lib/db'
import { authUsers, videoAdmins, videoMemberStatus, videoSubscriptions, videoWallets } from '@/lib/admin-schema'

export async function GET(request: Request) {
  if (!(await getAdminUser(request))) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const users = await db.select({ id: authUsers.id, name: authUsers.name, email: authUsers.email, image: authUsers.image, emailVerified: authUsers.emailVerified, createdAt: authUsers.createdAt }).from(authUsers).orderBy(desc(authUsers.createdAt)).limit(200)
  const userIds = users.map((user) => user.id)
  const [admins, statuses, wallets, subscriptions] = userIds.length ? await Promise.all([
    db.select({ userId: videoAdmins.userId }).from(videoAdmins).where(inArray(videoAdmins.userId, userIds)),
    db.select({ userId: videoMemberStatus.userId, status: videoMemberStatus.status }).from(videoMemberStatus).where(inArray(videoMemberStatus.userId, userIds)),
    db.select({ userId: videoWallets.userId, balanceCents: videoWallets.balanceCents }).from(videoWallets).where(inArray(videoWallets.userId, userIds)),
    db.select({ userId: videoSubscriptions.userId, status: videoSubscriptions.status, currentPeriodEnd: videoSubscriptions.currentPeriodEnd }).from(videoSubscriptions).where(inArray(videoSubscriptions.userId, userIds)),
  ]) : [[], [], [], []]
  const adminIds = new Set(admins.map(({ userId }) => userId))
  const statusById = new Map(statuses.map(({ userId, status }) => [userId, status]))
  const walletById = new Map(wallets.map(({ userId, balanceCents }) => [userId, balanceCents]))
  const subscriptionById = new Map(subscriptions.map(({ userId, status, currentPeriodEnd }) => [userId, { status, currentPeriodEnd: currentPeriodEnd?.toISOString() ?? null }]))
  return Response.json({ users: users.map((user) => ({ ...user, isAdmin: adminIds.has(user.id), status: statusById.get(user.id) ?? 'active', balanceCents: walletById.get(user.id) ?? 0, subscription: subscriptionById.get(user.id) ?? { status: 'free', currentPeriodEnd: null }, createdAt: user.createdAt.toISOString() })) }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(request: Request) {
  if (!(await authorizeMutation(request))) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  let input: unknown
  try { input = await request.json() } catch { return Response.json({ error: 'Invalid request' }, { status: 400 }) }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return Response.json({ error: 'Invalid request' }, { status: 400 })
  const values = input as Record<string, unknown>
  const name = typeof values.name === 'string' ? values.name.trim() : ''
  const email = typeof values.email === 'string' ? values.email.trim().toLowerCase() : ''
  const password = typeof values.password === 'string' ? values.password : ''
  if (!name || name.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || password.length < 8 || password.length > 128) return Response.json({ error: 'Enter a name, valid email, and password between 8 and 128 characters.' }, { status: 400 })
  try {
    const created = await auth.api.signUpEmail({ body: { name, email, password } })
    if (!created?.user?.id) throw new Error('User creation returned no account.')
    return Response.json({ success: true, user: { id: created.user.id, name: created.user.name, email: created.user.email } }, { status: 201 })
  } catch (error) {
    console.error('Could not create member account', error)
    return Response.json({ error: 'Could not create account. The email may already be registered.' }, { status: 409 })
  }
}
