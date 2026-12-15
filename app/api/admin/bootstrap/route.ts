import { count, eq, sql } from 'drizzle-orm'
import { authorizeUserMutation } from '@/lib/access'
import { db } from '@/lib/db'
import { authUsers, videoAdmins } from '@/lib/admin-schema'

export async function POST(request: Request) {
  const actor = await authorizeUserMutation(request)
  if (!actor) return Response.json({ error: 'Sign in with an active account to continue.' }, { status: 401 })

  const allowedEmail = process.env.ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase()
  if (!allowedEmail) return Response.json({ error: 'First-admin setup is not configured for this deployment.' }, { status: 503 })

  try {
    await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext('frame-video-admins'))`)

      const [adminCount] = await tx.select({ value: count() }).from(videoAdmins)
      if (Number(adminCount.value) > 0) throw new Error('ADMIN_BOOTSTRAP_CLOSED')

      const [user] = await tx.select({ id: authUsers.id, email: authUsers.email, emailVerified: authUsers.emailVerified }).from(authUsers).where(eq(authUsers.id, actor.id)).limit(1)
      if (!user || !user.emailVerified || user.email.trim().toLowerCase() !== allowedEmail) throw new Error('ADMIN_BOOTSTRAP_NOT_ELIGIBLE')

      await tx.insert(videoAdmins).values({ userId: user.id }).onConflictDoNothing()
      await tx.update(authUsers).set({ role: 'admin', updatedAt: new Date() }).where(eq(authUsers.id, user.id))
    })
  } catch (error) {
    if (error instanceof Error && error.message === 'ADMIN_BOOTSTRAP_CLOSED') return Response.json({ error: 'First-admin setup has already been completed.' }, { status: 409 })
    if (error instanceof Error && error.message === 'ADMIN_BOOTSTRAP_NOT_ELIGIBLE') return Response.json({ error: 'This verified account is not authorized for first-admin setup.' }, { status: 403 })
    console.error('Could not complete first-admin setup', error)
    return Response.json({ error: 'Could not complete first-admin setup.' }, { status: 500 })
  }

  return Response.json({ success: true }, { status: 201, headers: { 'Cache-Control': 'no-store' } })
}
