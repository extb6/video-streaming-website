import { authorizeMutation } from '@/lib/access'
import { sendProjectEmail } from '@/lib/mailer'

export async function POST(request: Request) {
  const actor = await authorizeMutation(request)
  if (!actor) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  let input: unknown
  try { input = await request.json() } catch { return Response.json({ error: 'Invalid request' }, { status: 400 }) }
  const to = input && typeof input === 'object' && !Array.isArray(input) ? (input as Record<string, unknown>).to : null
  if (typeof to !== 'string' || to.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return Response.json({ error: 'Enter a valid test email address.' }, { status: 400 })
  try {
    await sendProjectEmail(to, 'Resend delivery test', 'Your project Resend email delivery is working.')
    return Response.json({ success: true })
  } catch (error) {
    console.error('Resend delivery test failed', error)
    return Response.json({ error: 'Could not send a test email. Check the Resend integration and verified sender domain.' }, { status: 502 })
  }
}
