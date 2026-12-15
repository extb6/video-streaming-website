BEGIN;

ALTER TABLE public.video_payment_settings
  ADD COLUMN IF NOT EXISTS plans jsonb NOT NULL DEFAULT '[{"id":"starter","name":"Starter","monthlyPriceCents":280,"yearlyDiscountCents":600},{"id":"creator","name":"Creator","monthlyPriceCents":1189,"yearlyDiscountCents":2000},{"id":"pro","name":"Pro","monthlyPriceCents":2499,"yearlyDiscountCents":4800},{"id":"studio","name":"Studio","monthlyPriceCents":4999,"yearlyDiscountCents":12000}]'::jsonb;

ALTER TABLE public.video_payment_requests
  ADD COLUMN IF NOT EXISTS plan_name varchar(80) NOT NULL DEFAULT 'Starter',
  ADD COLUMN IF NOT EXISTS billing_interval varchar(10) NOT NULL DEFAULT 'monthly';

COMMIT;
