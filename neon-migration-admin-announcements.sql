ALTER TABLE public.video_comments
  ADD COLUMN IF NOT EXISTS admin_reply text,
  ADD COLUMN IF NOT EXISTS admin_reply_by text,
  ADD COLUMN IF NOT EXISTS admin_reply_at timestamptz;

CREATE TABLE IF NOT EXISTS public.video_announcements (
  id text PRIMARY KEY,
  title varchar(120) NOT NULL,
  body varchar(2000) NOT NULL,
  is_pinned boolean NOT NULL DEFAULT false,
  is_published boolean NOT NULL DEFAULT true,
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS video_announcements_published_pinned_created_idx
  ON public.video_announcements (is_published, is_pinned, created_at DESC);
