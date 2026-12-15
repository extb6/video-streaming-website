BEGIN;

CREATE TABLE public."user" (
  id text PRIMARY KEY,
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  "emailVerified" boolean NOT NULL DEFAULT false,
  image text,
  role text NOT NULL DEFAULT 'user',
  banned boolean NOT NULL DEFAULT false,
  "banReason" text,
  "banExpires" timestamp,
  "createdAt" timestamp NOT NULL DEFAULT now(),
  "updatedAt" timestamp NOT NULL DEFAULT now()
);

CREATE TABLE public."session" (
  id text PRIMARY KEY,
  "expiresAt" timestamp NOT NULL,
  token text NOT NULL UNIQUE,
  "createdAt" timestamp NOT NULL DEFAULT now(),
  "updatedAt" timestamp NOT NULL DEFAULT now(),
  "ipAddress" text,
  "userAgent" text,
  "userId" text NOT NULL REFERENCES public."user" (id) ON DELETE CASCADE,
  "impersonatedBy" text,
  "activeOrganizationId" text
);

CREATE TABLE public."account" (
  id text PRIMARY KEY,
  "accountId" text NOT NULL,
  "providerId" text NOT NULL,
  "userId" text NOT NULL REFERENCES public."user" (id) ON DELETE CASCADE,
  "accessToken" text,
  "refreshToken" text,
  "idToken" text,
  "accessTokenExpiresAt" timestamp,
  "refreshTokenExpiresAt" timestamp,
  scope text,
  password text,
  "createdAt" timestamp NOT NULL DEFAULT now(),
  "updatedAt" timestamp NOT NULL DEFAULT now(),
  CONSTRAINT account_provider_account_unique UNIQUE ("providerId", "accountId")
);

CREATE TABLE public.verification (
  id text PRIMARY KEY,
  identifier text NOT NULL,
  value text NOT NULL,
  "expiresAt" timestamp NOT NULL,
  "createdAt" timestamp NOT NULL DEFAULT now(),
  "updatedAt" timestamp NOT NULL DEFAULT now()
);

CREATE TABLE public.video_admins (
  user_id text PRIMARY KEY,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.video_categories (
  name text PRIMARY KEY,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.video_ads (
  id text PRIMARY KEY,
  title varchar(120) NOT NULL,
  body text NOT NULL DEFAULT '',
  image_url text,
  target_url text NOT NULL,
  campaign_code varchar(40),
  status text NOT NULL DEFAULT 'draft',
  start_at timestamp with time zone,
  end_at timestamp with time zone,
  created_by text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.video_payment_settings (
  id integer PRIMARY KEY DEFAULT 1,
  plan_name varchar(80) NOT NULL DEFAULT 'Frame Premium',
  currency char(3) NOT NULL DEFAULT 'USD',
  price_cents integer NOT NULL DEFAULT 999,
  payment_instructions text NOT NULL DEFAULT '',
  payment_url text,
  support_email varchar(254),
  updated_by text,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.video_payment_requests (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  amount_cents integer NOT NULL,
  currency char(3) NOT NULL,
  payment_reference varchar(200) NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  verified_by text,
  verified_at timestamp with time zone,
  review_note varchar(500),
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.video_subscriptions (
  user_id text PRIMARY KEY,
  status text NOT NULL DEFAULT 'free',
  current_period_start timestamp with time zone,
  current_period_end timestamp with time zone,
  current_payment_request_id text,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.video_watch_history (
  user_id text NOT NULL,
  video_id text NOT NULL,
  last_position_seconds integer NOT NULL DEFAULT 0,
  watched_at timestamp with time zone NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, video_id)
);

CREATE TABLE public.video_wallets (
  user_id text PRIMARY KEY,
  balance_cents integer NOT NULL DEFAULT 0,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.video_wallet_transactions (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  actor_id text NOT NULL,
  kind text NOT NULL,
  amount_cents integer NOT NULL,
  balance_after_cents integer NOT NULL,
  note varchar(500),
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.video_notifications (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  title varchar(120) NOT NULL,
  body text NOT NULL,
  action_url text,
  read_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.video_site_settings (
  id smallint PRIMARY KEY DEFAULT 1,
  project_name varchar(80) NOT NULL,
  tagline varchar(160) NOT NULL,
  description varchar(500) NOT NULL,
  logo_url text,
  support_email varchar(254),
  videos_per_row integer NOT NULL DEFAULT 4,
  videos_per_page integer NOT NULL DEFAULT 24,
  updated_by text,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.video_smtp_settings (
  id smallint PRIMARY KEY DEFAULT 1,
  host varchar(255) NOT NULL,
  port integer NOT NULL,
  secure boolean NOT NULL DEFAULT false,
  username varchar(255),
  password_ciphertext text,
  password_iv text,
  password_auth_tag text,
  from_name varchar(120) NOT NULL,
  from_email varchar(254) NOT NULL,
  updated_by text,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.video_member_status (
  user_id text PRIMARY KEY,
  status text NOT NULL DEFAULT 'active',
  note varchar(500),
  updated_by text,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.video_reactions (
  user_id text NOT NULL,
  video_id text NOT NULL,
  reaction text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, video_id)
);

CREATE TABLE public.videos (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  title text NOT NULL,
  description text NOT NULL,
  category text NOT NULL,
  blob_path text NOT NULL,
  mime_type text NOT NULL,
  thumbnail_blob_path text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  published boolean NOT NULL DEFAULT false,
  premium_only boolean NOT NULL DEFAULT false,
  view_count integer NOT NULL DEFAULT 0
);

CREATE INDEX session_user_id_idx ON public."session" ("userId");
CREATE INDEX account_user_id_idx ON public."account" ("userId");
CREATE INDEX verification_identifier_idx ON public.verification (identifier);
CREATE INDEX videos_published_created_idx ON public.videos (published, created_at DESC);
CREATE INDEX videos_category_created_idx ON public.videos (category, created_at DESC);
CREATE INDEX video_ads_status_schedule_idx ON public.video_ads (status, start_at, end_at);
CREATE INDEX video_payment_requests_user_created_idx ON public.video_payment_requests (user_id, created_at DESC);
CREATE INDEX video_payment_requests_status_created_idx ON public.video_payment_requests (status, created_at DESC);
CREATE INDEX video_subscriptions_status_period_idx ON public.video_subscriptions (status, current_period_end);
CREATE INDEX video_watch_history_video_watched_idx ON public.video_watch_history (video_id, watched_at DESC);
CREATE INDEX video_wallet_transactions_user_created_idx ON public.video_wallet_transactions (user_id, created_at DESC);
CREATE INDEX video_notifications_user_created_idx ON public.video_notifications (user_id, created_at DESC);
CREATE INDEX video_reactions_video_reaction_idx ON public.video_reactions (video_id, reaction);

DO $$
DECLARE
  relation_name text;
BEGIN
  FOREACH relation_name IN ARRAY ARRAY[
    'user', 'session', 'account', 'verification', 'video_admins',
    'video_categories', 'video_ads', 'video_payment_settings',
    'video_payment_requests', 'video_subscriptions', 'video_watch_history',
    'video_wallets', 'video_wallet_transactions', 'video_notifications',
    'video_site_settings', 'video_smtp_settings', 'video_member_status',
    'video_reactions', 'videos'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', relation_name);
    EXECUTE format(
      'REVOKE ALL PRIVILEGES ON TABLE public.%I FROM PUBLIC, anon, authenticated, service_role',
      relation_name
    );
  END LOOP;
END
$$;

COMMIT;
