BEGIN;

ALTER TABLE public.video_site_settings
  ADD COLUMN IF NOT EXISTS seo_title varchar(70) NOT NULL DEFAULT 'cursory.click — Stories worth watching',
  ADD COLUMN IF NOT EXISTS seo_description varchar(300) NOT NULL DEFAULT 'Discover remarkable stories, follow independent creators, and stream the videos worth your time on cursory.click.',
  ADD COLUMN IF NOT EXISTS seo_keywords varchar(1200) NOT NULL DEFAULT 'video streaming, independent creators, stories, watch videos, short films',
  ADD COLUMN IF NOT EXISTS seo_social_title varchar(70) NOT NULL DEFAULT 'Stories worth watching | cursory.click',
  ADD COLUMN IF NOT EXISTS seo_social_description varchar(300) NOT NULL DEFAULT 'A home for remarkable videos and the creators who make them. Discover your next story on cursory.click.',
  ADD COLUMN IF NOT EXISTS seo_image_url text NOT NULL DEFAULT '/seo-banner.png',
  ADD COLUMN IF NOT EXISTS canonical_url varchar(2048) NOT NULL DEFAULT '';

COMMIT;
