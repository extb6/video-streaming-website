import 'server-only'
import { createClient } from '@supabase/supabase-js'
import { del, list } from '@vercel/blob'

export const VIDEO_STORAGE_BUCKET = 'frame-private-videos'
const SUPABASE_PATH_PREFIX = 'supabase:'

export function toSupabaseVideoPath(reference: string | null | undefined) {
  if (!reference?.startsWith(SUPABASE_PATH_PREFIX)) return null
  return reference.slice(SUPABASE_PATH_PREFIX.length)
}

export function toSupabaseVideoReference(path: string) {
  return `${SUPABASE_PATH_PREFIX}${path}`
}

export function getResumableUploadEndpoint() {
  const projectUrl = process.env.SUPABASE_URL
  if (!projectUrl) throw new Error('Supabase Storage is not configured.')

  const url = new URL(projectUrl)
  const directHost = url.hostname.endsWith('.supabase.co')
    ? url.hostname.replace(/\.supabase\.co$/, '.storage.supabase.co')
    : url.host

  return `${url.protocol}//${directHost}/storage/v1/upload/resumable/sign`
}

export function createVideoStorageAdminClient() {
  const projectUrl = process.env.SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!projectUrl || !serviceKey) throw new Error('Supabase Storage is not configured.')

  return createClient(projectUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}

export async function deleteVideoAssets(references: Array<string | null | undefined>) {
  const supabasePaths = references
    .map(toSupabaseVideoPath)
    .filter((path): path is string => Boolean(path))
  const legacyPaths = references.filter((path): path is string => Boolean(path) && !toSupabaseVideoPath(path))

  if (supabasePaths.length) {
    const { error } = await createVideoStorageAdminClient()
      .storage
      .from(VIDEO_STORAGE_BUCKET)
      .remove(supabasePaths)
    if (error) throw error
  }

  for (const path of legacyPaths) {
    const { blobs } = await list({ prefix: path, limit: 2 })
    const storedBlob = blobs.find((blob) => blob.pathname === path)
    if (storedBlob) await del(storedBlob.url)
  }
}
