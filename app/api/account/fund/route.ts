import { randomUUID } from 'node:crypto'
import { and, desc, eq, sql } from 'drizzle-orm'
import { authorizeUserMutation, getActiveUser } from '@/lib/access'
import { db } from '@/lib/db'
import { videoFundRequests, videoWallets } from '@/lib/admin-schema'
import { getPaymentSettings } from '@/lib/monetization'

const MAX_FUNDING_CENTS = 10_000_000

export async function GET(request: Request) {
  const user = await getActiveUser(request)
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const [settings, wallets, requests] = await Promise.all([
    getPaymentSettings(),
    db.select({ balanceCents: videoWallets.balanceCents }).from(videoWallets).where(eq(videoWallets.userId, user.id)).limit(1),
    db.select({ id: videoFundRequests.id, amountCents: videoFundRequests.amountCents, currency: videoFundRequests.currency, paymentReference: videoFundRequests.paymentReference, status: videoFundRequests.status, paymentMethod: videoFundRequests.paymentMethod, paymentStatus: videoFundRequests.paymentStatus, invoiceUrl: videoFundRequests.invoiceUrl, payCurrency: videoFundRequests.payCurrency, payAmount: videoFundRequests.payAmount, expiresAt: videoFundRequests.expiresAt, reviewNote: videoFundRequests.reviewNote, createdAt: videoFundRequests.createdAt }).from(videoFundRequests).where(eq(videoFundRequests.userId, user.id)).orderBy(desc(videoFundRequests.createdAt)).limit(30),
  ])
  return Response.json({
    settings: { currency: settings.currency, paymentInstructions: settings.paymentInstructions, paymentUrl: settings.paymentUrl, supportEmail: settings.supportEmail, bankDepositEnabled: settings.bankDepositEnabled, cryptoDepositEnabled: settings.cryptoDepositEnabled, cryptoPayCurrency: settings.cryptoPayCurrency },
    balanceCents: wallets[0]?.balanceCents ?? 0,
    requests: requests.map((item) => ({ ...item, createdAt: item.createdAt.toISOString(), expiresAt: item.expiresAt?.toISOString() ?? null })),
  }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(request: Request) {
  const user = await authorizeUserMutation(request)
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  let input: unknown
  try { input = await request.json() } catch { return Response.json({ error: 'Invalid request' }, { status: 400 }) }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return Response.json({ error: 'Invalid request' }, { status: 400 })
  const values = input as Record<string, unknown>
  const amountCents = values.amountCents
  const paymentMethod = values.paymentMethod
  const paymentReference = typeof values.paymentReference === 'string' ? values.paymentReference.trim() : ''
  if (!Number.isInteger(amountCents) || (amountCents as number) < 1 || (amountCents as number) > MAX_FUNDING_CENTS) return Response.json({ error: 'Enter an amount from 0.01 to 100,000.' }, { status: 400 })
  if (paymentMethod !== 'bank' && paymentMethod !== 'crypto') return Response.json({ error: 'Choose a supported deposit method.' }, { status: 400 })
  if (paymentMethod === 'bank' && (paymentReference.length < 1 || paymentReference.length > 200)) return Response.json({ error: 'Enter a payment reference up to 200 characters.' }, { status: 400 })

  const settings = await getPaymentSettings()
  if (paymentMethod === 'bank' && !settings.bankDepositEnabled) return Response.json({ error: 'Bank deposits are currently unavailable.' }, { status: 409 })
  if (paymentMethod === 'crypto' && !settings.cryptoDepositEnabled) return Response.json({ error: 'Crypto deposits are currently unavailable.' }, { status: 409 })
  if (paymentMethod === 'bank' && !settings.paymentInstructions.trim()) return Response.json({ error: 'Bank deposit instructions are not configured yet.' }, { status: 503 })
  if (paymentMethod === 'crypto' && (!process.env.NOWPAYMENTS_API_KEY || !process.env.NOWPAYMENTS_IPN_SECRET)) return Response.json({ error: 'Crypto deposits are not configured yet. Please contact support.' }, { status: 503 })

  const id = randomUUID()
  const result = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${user.id}))`)
    const [pending] = await tx.select({ id: videoFundRequests.id }).from(videoFundRequests).where(and(eq(videoFundRequests.userId, user.id), eq(videoFundRequests.status, 'pending'))).limit(1)
    if (pending) return false
    await tx.insert(videoFundRequests).values({
      id,
      userId: user.id,
      amountCents: amountCents as number,
      currency: settings.currency,
      paymentReference: paymentMethod === 'bank' ? paymentReference : `Crypto deposit ${id}`,
      paymentMethod,
      paymentStatus: paymentMethod === 'crypto' ? 'creating' : 'waiting',
      payCurrency: paymentMethod === 'crypto' ? settings.cryptoPayCurrency : null,
      status: 'pending',
    })
    return true
  })
  if (!result) return Response.json({ error: 'You already have a funding request waiting for payment or review.' }, { status: 409 })

  if (paymentMethod === 'bank') return Response.json({ success: true, id }, { status: 201 })

  const configuredBaseUrl = process.env.BETTER_AUTH_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : process.env.V0_RUNTIME_URL)
  let siteUrl: URL
  try {
    siteUrl = new URL(configuredBaseUrl ?? '')
    if (siteUrl.protocol !== 'https:') throw new Error('Secure callback URL required')
  } catch {
    await db.update(videoFundRequests).set({ paymentStatus: 'error', status: 'rejected', reviewedAt: new Date(), reviewNote: 'Secure callback URL is not configured.' }).where(and(eq(videoFundRequests.id, id), eq(videoFundRequests.userId, user.id), eq(videoFundRequests.status, 'pending')))
    return Response.json({ error: 'Crypto deposits are unavailable until a secure site URL is configured.' }, { status: 503 })
  }
  const payload = {
    price_amount: ((amountCents as number) / 100).toFixed(2),
    price_currency: settings.currency.toLowerCase(),
    pay_currency: settings.cryptoPayCurrency,
    order_id: id,
    order_description: `Wallet deposit ${id}`,
    ipn_callback_url: new URL('/api/payments/nowpayments/webhook', siteUrl).toString(),
    success_url: new URL('/account/fund?deposit=created', siteUrl).toString(),
    cancel_url: new URL('/account/fund?deposit=cancelled', siteUrl).toString(),
  }

  try {
    const response = await fetch('https://api.nowpayments.io/v1/invoice', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': process.env.NOWPAYMENTS_API_KEY! },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15_000),
      cache: 'no-store',
    })
    if (!response.ok) throw new Error('Provider rejected invoice request')
    const invoice = await response.json() as { id?: string | number; invoice_url?: string; expiration_estimate_date?: string }
    const invoiceId = invoice.id == null ? '' : String(invoice.id)
    const invoiceUrl = typeof invoice.invoice_url === 'string' ? invoice.invoice_url : ''
    const parsedUrl = new URL(invoiceUrl)
    if (!invoiceId || invoiceId.length > 200 || parsedUrl.protocol !== 'https:' || !(parsedUrl.hostname === 'nowpayments.io' || parsedUrl.hostname.endsWith('.nowpayments.io'))) throw new Error('Provider returned an invalid invoice')
    const expiration = typeof invoice.expiration_estimate_date === 'string' ? new Date(invoice.expiration_estimate_date) : null
    const expiresAt = expiration && Number.isFinite(expiration.getTime()) ? expiration : null
    await db.update(videoFundRequests).set({ providerInvoiceId: invoiceId, invoiceUrl, expiresAt, paymentStatus: 'waiting' }).where(and(eq(videoFundRequests.id, id), eq(videoFundRequests.userId, user.id), eq(videoFundRequests.status, 'pending')))
    return Response.json({ success: true, id, invoiceUrl, expiresAt: expiresAt?.toISOString() ?? null }, { status: 201 })
  } catch {
    await db.update(videoFundRequests).set({ paymentStatus: 'error', status: 'rejected', reviewedAt: new Date(), reviewNote: 'The payment provider did not create an invoice.' }).where(and(eq(videoFundRequests.id, id), eq(videoFundRequests.userId, user.id), eq(videoFundRequests.status, 'pending')))
    return Response.json({ error: 'The crypto invoice could not be created. You can try again or contact support.' }, { status: 502 })
  }
}
