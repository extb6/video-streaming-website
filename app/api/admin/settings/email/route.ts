import { getAdminUser } from '@/lib/admin-auth'

export async function GET(request: Request) {
  if (!(await getAdminUser(request))) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const apiConfigured = Boolean(process.env.RESEND_API_KEY)
  const senderDomain = process.env.RESEND_EMAIL_DOMAIN?.trim().toLowerCase() ?? ''
  const domainConfigured = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(senderDomain)

  return Response.json({ settings: { provider: 'Resend', configured: apiConfigured && domainConfigured, sender: domainConfigured ? `noreply@${senderDomain}` : null } }, { headers: { 'Cache-Control': 'no-store' } })
}
