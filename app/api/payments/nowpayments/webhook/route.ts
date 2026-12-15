import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { videoFundRequests, videoNotifications, videoWalletTransactions, videoWallets } from '@/lib/admin-schema'

function sortJson(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortJson)
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).sort(([left], [right]) => left < right ? -1 : left > right ? 1 : 0).map(([key, entry]) => [key, sortJson(entry)]))
  }
  return value
}

function validSignature(body: Record<string, unknown>, provided: string | null, secret: string) {
  if (!provided || !/^[\da-f]{128}$/i.test(provided)) return false
  const expected = createHmac('sha512', secret).update(JSON.stringify(sortJson(body))).digest()
  const actual = Buffer.from(provided, 'hex')
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}

function amountToCents(value: unknown) {
  const text = typeof value === 'number' && Number.isFinite(value) ? String(value) : typeof value === 'string' ? value : ''
  if (!/^\d{1,8}(?:\.\d{1,2})?$/.test(text)) return null
  const [whole, fraction = ''] = text.split('.')
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
}

const paymentStatuses = new Set(['waiting', 'confirming', 'confirmed', 'sending', 'partially_paid', 'finished', 'failed', 'refunded', 'expired'])

function providerId(value: unknown) {
  if (typeof value !== 'string' && !(typeof value === 'number' && Number.isSafeInteger(value))) return ''
  const id = String(value)
  return /^[a-zA-Z0-9._:-]{1,200}$/.test(id) ? id : ''
}

function positivePayAmount(value: unknown) {
  const text = typeof value === 'number' && Number.isFinite(value) ? String(value) : typeof value === 'string' ? value : ''
  if (!/^\d{1,18}(?:\.\d{1,12})?$/.test(text)) return null
  const amount = Number(text)
  return Number.isFinite(amount) && amount > 0 ? amount : null
}

async function readLimitedBody(request: Request, maximumBytes: number) {
  const reader = request.body?.getReader()
  if (!reader) return ''
  const chunks: Uint8Array[] = []
  let size = 0
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > maximumBytes) {
      await reader.cancel()
      return null
    }
    chunks.push(value)
  }
  const body = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) {
    body.set(chunk, offset)
    offset += chunk.byteLength
  }
  return new TextDecoder().decode(body)
}

export async function POST(request: Request) {
  const secret = process.env.NOWPAYMENTS_IPN_SECRET
  if (!secret) return Response.json({ error: 'Webhook is not configured.' }, { status: 503 })
  const contentLengthHeader = request.headers.get('content-length')
  if (contentLengthHeader && (!/^\d+$/.test(contentLengthHeader) || Number(contentLengthHeader) > 32_768)) return Response.json({ error: 'Payload too large.' }, { status: 413 })
  let body: unknown
  try {
    const raw = await readLimitedBody(request, 32_768)
    if (raw === null) return Response.json({ error: 'Payload too large.' }, { status: 413 })
    body = JSON.parse(raw)
  } catch {
    return Response.json({ error: 'Invalid payload.' }, { status: 400 })
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return Response.json({ error: 'Invalid payload.' }, { status: 400 })
  const event = body as Record<string, unknown>
  if (!validSignature(event, request.headers.get('x-nowpayments-sig'), secret)) return Response.json({ error: 'Invalid signature.' }, { status: 401 })

  const orderId = typeof event.order_id === 'string' ? event.order_id : ''
  const paymentId = providerId(event.payment_id)
  const invoiceId = providerId(event.invoice_id)
  const paymentStatus = typeof event.payment_status === 'string' ? event.payment_status.toLowerCase() : ''
  const amountCents = amountToCents(event.price_amount)
  const payAmount = positivePayAmount(event.pay_amount)
  const priceCurrency = typeof event.price_currency === 'string' ? event.price_currency.toUpperCase() : ''
  const payCurrency = typeof event.pay_currency === 'string' ? event.pay_currency.toLowerCase() : ''
  if (!orderId || orderId.length > 100 || !paymentId || !invoiceId || !paymentStatuses.has(paymentStatus) || amountCents == null || (paymentStatus === 'finished' && payAmount == null) || !/^[A-Z]{3}$/.test(priceCurrency) || !/^[a-z0-9]{2,32}$/.test(payCurrency)) return Response.json({ error: 'Invalid payment details.' }, { status: 400 })

  try {
    const result = await db.transaction(async (tx) => {
      const [funding] = await tx.select({ id: videoFundRequests.id, userId: videoFundRequests.userId, amountCents: videoFundRequests.amountCents, currency: videoFundRequests.currency, paymentMethod: videoFundRequests.paymentMethod, paymentStatus: videoFundRequests.paymentStatus, payCurrency: videoFundRequests.payCurrency, status: videoFundRequests.status, providerInvoiceId: videoFundRequests.providerInvoiceId }).from(videoFundRequests).where(eq(videoFundRequests.id, orderId)).for('update').limit(1)
      if (!funding || funding.paymentMethod !== 'crypto') return 'not-found' as const
      if (funding.amountCents !== amountCents || funding.currency.trim().toUpperCase() !== priceCurrency) return 'amount-mismatch' as const
      if (funding.payCurrency?.toLowerCase() !== payCurrency) return 'currency-mismatch' as const
      if (invoiceId !== funding.providerInvoiceId) return 'invoice-mismatch' as const
      if (funding.paymentStatus === 'finished' || funding.status === 'approved') return 'duplicate' as const
      if (funding.status === 'rejected') return 'duplicate' as const

      const [samePayment] = await tx.select({ id: videoFundRequests.id }).from(videoFundRequests).where(eq(videoFundRequests.providerPaymentId, paymentId)).limit(1)
      if (samePayment && samePayment.id !== funding.id) return 'duplicate-payment' as const

      if (paymentStatus !== 'finished') {
        await tx.update(videoFundRequests).set({ providerPaymentId: paymentId, payAmount, paymentStatus }).where(eq(videoFundRequests.id, funding.id))
        return 'updated' as const
      }

      const now = new Date()
      await tx.update(videoFundRequests).set({ providerPaymentId: paymentId, payAmount, paymentStatus: 'finished', status: 'approved', reviewedAt: now, reviewNote: 'Verified automatically by NOWPayments IPN' }).where(eq(videoFundRequests.id, funding.id))
      await tx.insert(videoWallets).values({ userId: funding.userId, balanceCents: 0, updatedAt: now }).onConflictDoNothing()
      const [wallet] = await tx.select({ balanceCents: videoWallets.balanceCents }).from(videoWallets).where(eq(videoWallets.userId, funding.userId)).for('update')
      const balanceAfterCents = wallet.balanceCents + funding.amountCents
      await tx.update(videoWallets).set({ balanceCents: balanceAfterCents, updatedAt: now }).where(eq(videoWallets.userId, funding.userId))
      await tx.insert(videoWalletTransactions).values({ id: randomUUID(), userId: funding.userId, actorId: 'nowpayments', kind: 'crypto_funding_credit', amountCents: funding.amountCents, balanceAfterCents, note: `NOWPayments · ${priceCurrency} · ${paymentId}`, createdAt: now })
      await tx.insert(videoNotifications).values({ id: randomUUID(), userId: funding.userId, title: 'Crypto deposit received', body: `${new Intl.NumberFormat('en', { style: 'currency', currency: priceCurrency }).format(funding.amountCents / 100)} has been added to your wallet.`, actionUrl: '/account/fund', createdAt: now })
      return 'credited' as const
    })

    if (result === 'not-found') return Response.json({ error: 'Funding request not found.' }, { status: 404 })
    if (result === 'amount-mismatch' || result === 'currency-mismatch' || result === 'invoice-mismatch') return Response.json({ error: 'Payment details did not match the funding request.' }, { status: 400 })
    if (result === 'duplicate-payment') return Response.json({ error: 'Payment was already applied to another request.' }, { status: 409 })
    return Response.json({ received: true }, { status: 200 })
  } catch (error) {
    console.error('NOWPayments callback could not be applied', error)
    return Response.json({ error: 'Could not apply payment notification.' }, { status: 500 })
  }
}
