import { betterAuth } from 'better-auth'
import { admin as adminPlugin } from 'better-auth/plugins'
import { db, pool } from '@/lib/db'
import { authUsers, videoAdmins } from '@/lib/admin-schema'
import { count, eq, sql } from 'drizzle-orm'

export const auth = betterAuth({
  database: pool,
  baseURL: process.env.BETTER_AUTH_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : process.env.V0_RUNTIME_URL),
  emailAndPassword: { enabled: true, autoSignIn: true },
  trustedOrigins: [
    ...(process.env.NODE_ENV === 'development' ? ['http://localhost:3000', ...[process.env.V0_RUNTIME_URL, process.env.V0_DEV_APP_URL, process.env.V0_BUILD_URL, process.env.V0_SANDBOX_URL].filter((value): value is string => Boolean(value))] : []),
    ...(process.env.NODE_ENV === 'production' ? [process.env.VERCEL_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL].filter((value): value is string => Boolean(value)).map((value) => `https://${value}`) : []),
  ],
  session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
  plugins: [adminPlugin({ impersonationSessionDuration: 60 * 60 })],
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          await db.transaction(async (tx) => {
            await tx.execute(sql`select pg_advisory_xact_lock(hashtext('frame-video-admins'))`)
            const [adminCount] = await tx.select({ value: count() }).from(videoAdmins)
            if (adminCount.value === 0) {
              await tx.insert(videoAdmins).values({ userId: user.id }).onConflictDoNothing()
              await tx.update(authUsers).set({ role: 'admin' }).where(eq(authUsers.id, user.id))
            }
          })
        },
      },
    },
  },
  ...(process.env.NODE_ENV === 'development' ? { advanced: { defaultCookieAttributes: { sameSite: 'none' as const, secure: true } } } : {}),
})
