BEGIN;

ALTER TABLE public.video_payment_settings
  ADD COLUMN IF NOT EXISTS bank_deposit_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS crypto_deposit_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS crypto_pay_currency varchar(32) NOT NULL DEFAULT 'usdttrc20';

ALTER TABLE public.video_fund_requests
  ADD COLUMN IF NOT EXISTS payment_method text NOT NULL DEFAULT 'bank',
  ADD COLUMN IF NOT EXISTS provider_invoice_id text,
  ADD COLUMN IF NOT EXISTS provider_payment_id text,
  ADD COLUMN IF NOT EXISTS invoice_url text,
  ADD COLUMN IF NOT EXISTS pay_currency varchar(32),
  ADD COLUMN IF NOT EXISTS pay_amount numeric(30, 12),
  ADD COLUMN IF NOT EXISTS expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS payment_status text NOT NULL DEFAULT 'waiting';

CREATE UNIQUE INDEX IF NOT EXISTS video_fund_requests_provider_invoice_unique
  ON public.video_fund_requests (provider_invoice_id)
  WHERE provider_invoice_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS video_fund_requests_provider_payment_unique
  ON public.video_fund_requests (provider_payment_id)
  WHERE provider_payment_id IS NOT NULL;

COMMIT;
