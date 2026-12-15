import { eq } from 'drizzle-orm'
import { authorizeUserMutation } from '@/lib/access'
import { db } from '@/lib/db'
import { authUsers } from '@/lib/admin-schema'
import { createVideoStorageAdminClient } from '@/lib/video-storage'

const AVATAR_BUCKET = 'frame-profile-avatars'
const MAX_AVATAR_BYTES = 5 * 1024 * 1024
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])

function matchesImageType(bytes: Buffer, contentType: string) {
  if (contentType === 'image/jpeg') return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  if (contentType === 'image/png') return bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  if (contentType === 'image/webp') return bytes.length >= 12 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP'
  return false
}

export async function POST(request: Request) {
  const user = await authorizeUserMutation(request)
  if (!user) return Response.json({ error: 'Sign in to update your profile photo.' }, { status: 401 })

  let formData: FormData
  try { formData = await request.formData() } catch { return Response.json({ error: 'Choose a valid image file.' }, { status: 400 }) }
  const file = formData.get('avatar')
  if (!(file instanceof File) || !file.size || file.size > MAX_AVATAR_BYTES || !ALLOWED_TYPES.has(file.type)) {
    return Response.json({ error: 'Choose a JPEG, PNG, or WebP image up to 5 MB.' }, { status: 400 })
  }

  const bytes = Buffer.from(await file.arrayBuffer())
  if (!matchesImageType(bytes, file.type)) return Response.json({ error: 'The selected file does not match its image type.' }, { status: 400 })

  try {
    const storage = createVideoStorageAdminClient().storage.from(AVATAR_BUCKET)
    const path = `${user.id}/avatar`
    const { error: uploadError } = await storage.upload(path, bytes, {
      contentType: file.type,
      cacheControl: '31536000',
      upsert: true,
    })
    if (uploadError) throw uploadError

    const { data } = storage.getPublicUrl(path)
    const imageUrl = `${data.publicUrl}?v=${Date.now()}`
    await db.update(authUsers).set({ image: imageUrl, updatedAt: new Date() }).where(eq(authUsers.id, user.id))
    return Response.json({ success: true, imageUrl }, { headers: { 'Cache-Control': 'private, no-store' } })
  } catch (error) {
    console.error('Could not update profile avatar', error)
    return Response.json({ error: 'Could not save your profile photo. Please try again.' }, { status: 500 })
  }
}
