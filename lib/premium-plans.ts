import type { PremiumPlan } from '@/lib/admin-schema'

export const DEFAULT_PREMIUM_PLANS: PremiumPlan[] = [
  { id: 'starter', name: 'Starter', monthlyPriceCents: 280, yearlyDiscountCents: 600 },
  { id: 'creator', name: 'Creator', monthlyPriceCents: 1189, yearlyDiscountCents: 2000 },
  { id: 'pro', name: 'Pro', monthlyPriceCents: 2499, yearlyDiscountCents: 4800 },
  { id: 'studio', name: 'Studio', monthlyPriceCents: 4999, yearlyDiscountCents: 12000 },
]

export function getPlanPriceCents(plan: PremiumPlan, interval: 'monthly' | 'yearly') {
  return interval === 'yearly' ? plan.monthlyPriceCents * 12 - plan.yearlyDiscountCents : plan.monthlyPriceCents
}
