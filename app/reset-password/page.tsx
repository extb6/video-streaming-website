import { PasswordResetForm } from '@/components/password-reset-form'

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string | string[]; error?: string }> }) {
  const { token: rawToken, error } = await searchParams
  const token = typeof rawToken === 'string' ? rawToken : null

  return <main className="standalone">
    <a className="back-link" href="/">Back to cursory.click</a>
    <PasswordResetForm token={token} invalidToken={Boolean(error)} />
  </main>
}
