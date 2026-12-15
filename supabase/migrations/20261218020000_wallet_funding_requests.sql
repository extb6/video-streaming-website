ALTER TABLE public.video_site_settings ALTER COLUMN videos_per_row SET DEFAULT 2;
UPDATE public.video_site_settings SET videos_per_row = 2 WHERE id = 1;

CREATE TABLE public.video_fund_requests (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  amount_cents integer NOT NULL CHECK (amount_cents > 0 AND amount_cents <= 10000000),
  currency char(3) NOT NULL,
  payment_reference varchar(200) NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by text,
  reviewed_at timestamptz,
  review_note varchar(500),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX video_fund_requests_user_created_idx ON public.video_fund_requests (user_id, created_at DESC);
CREATE INDEX video_fund_requests_status_created_idx ON public.video_fund_requests (status, created_at DESC);
