import { after } from 'next/server'
import { sql } from 'drizzle-orm'
import { betterAuth } from 'better-auth'
import { admin as adminPlugin, emailOTP } from 'better-auth/plugins'
import { db, pool } from '@/lib/db'
import { notifyUser } from '@/lib/notifications'
import { sendProjectEmail } from '@/lib/mailer'

export const auth = betterAuth({
  database: pool,
  baseURL: process.env.BETTER_AUTH_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : process.env.V0_RUNTIME_URL),
  emailAndPassword: {
    enabled: true,
    autoSignIn: false,
    requireEmailVerification: true,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      after(async () => {
        try {
          await sendProjectEmail(
            user.email,
            'Reset your cursory.click password',
            `A password reset was requested for your account. Use this link to choose a new password: ${url}\n\nIf you did not request this, you can ignore this email.`,
          )
        } catch (error) {
          console.error('Failed to send a password reset email', error)
        }
      })
    },
    onPasswordReset: async ({ user }) => {
      await db.execute(sql`UPDATE "user" SET "emailVerified" = true, "updatedAt" = now() WHERE id = ${user.id}`)
    },
  },
  emailVerification: { sendOnSignUp: true, autoSignInAfterVerification: true },
  databaseHooks: { user: { create: { after: async (user) => { await notifyUser(user.id, 'account_created', {}) } } } },
  trustedOrigins: [
    ...(process.env.NODE_ENV === 'development' ? ['http://localhost:3000', ...[process.env.V0_RUNTIME_URL, process.env.V0_DEV_APP_URL, process.env.V0_BUILD_URL, process.env.V0_SANDBOX_URL].filter((value): value is string => Boolean(value))] : []),
    ...(process.env.NODE_ENV === 'production' ? ['https://cursory.click', process.env.VERCEL_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL].filter((value): value is string => Boolean(value)).map((value) => value.startsWith('https://') ? value : `https://${value}`) : []),
  ],
  session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
  plugins: [
    adminPlugin({ impersonationSessionDuration: 60 * 60 }),
    emailOTP({
      overrideDefaultEmailVerification: true,
      otpLength: 6,
      expiresIn: 10 * 60,
      allowedAttempts: 5,
      storeOTP: 'hashed',
      rateLimit: { window: 5 * 60, max: 3 },
      async sendVerificationOTP({ email, otp, type }) {
        const subject = type === 'email-verification' ? 'Verify your cursory.click account' : 'Your cursory.click verification code'
        await sendProjectEmail(email, subject, `Your verification code is ${otp}. It expires in 10 minutes. If you did not request this code, you can ignore this email.`)
      },
    }),
  ],
  ...(process.env.NODE_ENV === 'development' ? { advanced: { defaultCookieAttributes: { sameSite: 'none' as const, secure: true } } } : {}),
})
