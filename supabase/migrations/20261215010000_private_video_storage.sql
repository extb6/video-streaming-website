INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'frame-private-videos',
  'frame-private-videos',
  false,
  1073741824,
  ARRAY['video/mp4', 'video/webm', 'image/jpeg']::text[]
)
ON CONFLICT (id) DO NOTHING;
