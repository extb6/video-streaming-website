import 'server-only'

function getResendSender() {
  const domain = process.env.RESEND_EMAIL_DOMAIN?.trim().toLowerCase()
  if (!domain || domain.length > 253 || !/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain)) {
    throw new Error('Resend sender domain is not configured correctly.')
  }

  return `Cursory <noreply@${domain}>`
}

export async function sendProjectEmail(to: string, subject: string, text: string) {
  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) throw new Error('Resend is not configured.')

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from: getResendSender(), to: [to], subject, text }),
    signal: AbortSignal.timeout(15_000),
  })

  if (!response.ok) {
    throw new Error(`Resend rejected the email request (${response.status}).`)
  }
}
