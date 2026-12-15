import 'server-only'
import { and, desc, eq, gte, isNull, lte, or } from 'drizzle-orm'
import { db } from '@/lib/db'
import { videoAds, videoPaymentSettings, videoSubscriptions } from '@/lib/admin-schema'
import { DEFAULT_PREMIUM_PLANS } from '@/lib/premium-plans'

export type SubscriptionState = {
  status: 'free' | 'active' | 'expired' | 'canceled'
  currentPeriodStart: string | null
  currentPeriodEnd: string | null
}

export async function getSubscriptionState(userId: string): Promise<SubscriptionState> {
  const [subscription] = await db.select({
    status: videoSubscriptions.status,
    currentPeriodStart: videoSubscriptions.currentPeriodStart,
    currentPeriodEnd: videoSubscriptions.currentPeriodEnd,
  }).from(videoSubscriptions).where(eq(videoSubscriptions.userId, userId)).limit(1)

  if (!subscription) return { status: 'free', currentPeriodStart: null, currentPeriodEnd: null }
  const isActive = subscription.status === 'active' && Boolean(subscription.currentPeriodEnd && subscription.currentPeriodEnd.getTime() > Date.now())
  const status: SubscriptionState['status'] = isActive ? 'active' : subscription.status === 'canceled' ? 'canceled' : subscription.status === 'active' || subscription.status === 'expired' ? 'expired' : 'free'
  return {
    status,
    currentPeriodStart: subscription.currentPeriodStart?.toISOString() ?? null,
    currentPeriodEnd: subscription.currentPeriodEnd?.toISOString() ?? null,
  }
}

export async function getActiveVideoAd(userId?: string | null) {
  if (userId && (await getSubscriptionState(userId)).status === 'active') return null
  const now = new Date()
  const [ad] = await db.select({
    id: videoAds.id,
    title: videoAds.title,
    body: videoAds.body,
    imageUrl: videoAds.imageUrl,
    targetUrl: videoAds.targetUrl,
    campaignCode: videoAds.campaignCode,
  }).from(videoAds).where(and(
    eq(videoAds.status, 'active'),
    or(isNull(videoAds.startAt), lte(videoAds.startAt, now)),
    or(isNull(videoAds.endAt), gte(videoAds.endAt, now)),
  )).orderBy(desc(videoAds.createdAt)).limit(1)
  return ad ?? null
}

export async function getPaymentSettings() {
  const [settings] = await db.select().from(videoPaymentSettings).where(eq(videoPaymentSettings.id, 1)).limit(1)
  return settings ?? {
    id: 1,
    planName: DEFAULT_PREMIUM_PLANS[0].name,
    currency: 'USD',
    priceCents: DEFAULT_PREMIUM_PLANS[0].monthlyPriceCents,
    plans: DEFAULT_PREMIUM_PLANS,
    paymentInstructions: '',
    paymentUrl: null,
    supportEmail: null,
    bankDepositEnabled: true,
    cryptoDepositEnabled: false,
    cryptoPayCurrency: 'usdttrc20',
    updatedBy: null,
    updatedAt: new Date(0),
  }
}
