import { del } from '@vercel/blob'
import { and, count, eq, sql } from 'drizzle-orm'
import { authorizeMutation } from '@/lib/access'
import { db } from '@/lib/db'
import { authUsers, videoAdmins } from '@/lib/admin-schema'
import { videos } from '@/lib/videos'

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await authorizeMutation(request)
  if (!actor) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  const [target] = await db.select({ id: authUsers.id }).from(authUsers).where(eq(authUsers.id, id)).limit(1)
  if (!target) return Response.json({ error: 'Member not found.' }, { status: 404 })
  let input: unknown
  try { input = await request.json() } catch { return Response.json({ error: 'Invalid request' }, { status: 400 }) }
  if (!input || typeof input !== 'object' || Array.isArray(input) || typeof (input as Record<string, unknown>).admin !== 'boolean') return Response.json({ error: 'Choose whether this member should be an administrator.' }, { status: 400 })
  const makeAdmin = (input as { admin: boolean }).admin
  if (!makeAdmin && id === actor.id) return Response.json({ error: 'You cannot remove your own administrator access.' }, { status: 409 })
  try {
    await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext('frame-video-admins'))`)
      if (makeAdmin) {
        await tx.insert(videoAdmins).values({ userId: id }).onConflictDoNothing()
      } else {
        const [adminCount] = await tx.select({ value: count() }).from(videoAdmins)
        const [isAdmin] = await tx.select({ userId: videoAdmins.userId }).from(videoAdmins).where(eq(videoAdmins.userId, id)).limit(1)
        if (isAdmin && adminCount.value <= 1) throw new Error('LAST_ADMIN')
        await tx.delete(videoAdmins).where(eq(videoAdmins.userId, id))
      }
    })
  } catch (error) {
    if (error instanceof Error && error.message === 'LAST_ADMIN') return Response.json({ error: 'Keep at least one administrator.' }, { status: 409 })
    console.error('Could not update administrator access', error)
    return Response.json({ error: 'Could not update member access.' }, { status: 500 })
  }
  return Response.json({ success: true })
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await authorizeMutation(request)
  if (!actor) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  if (id === actor.id) return Response.json({ error: 'You cannot delete your own account from this screen.' }, { status: 409 })
  const [target] = await db.select({ id: authUsers.id }).from(authUsers).where(eq(authUsers.id, id)).limit(1)
  if (!target) return Response.json({ error: 'Member not found.' }, { status: 404 })
  const [admin] = await db.select({ userId: videoAdmins.userId }).from(videoAdmins).where(eq(videoAdmins.userId, id)).limit(1)
  if (admin) return Response.json({ error: 'Remove administrator access before deleting this account.' }, { status: 409 })
  const ownedVideos = await db.select({ id: videos.id, blobPath: videos.blobPath }).from(videos).where(eq(videos.userId, id))
  if (ownedVideos.length) await db.update(videos).set({ published: false }).where(eq(videos.userId, id))
  try {
    if (ownedVideos.length) await del(ownedVideos.map((video) => video.blobPath))
  } catch (error) {
    console.error('Could not remove member video files', error)
    return Response.json({ error: 'Video files could not be removed. The account was not deleted.' }, { status: 502 })
  }
  await db.transaction(async (tx) => {
    await tx.delete(videos).where(eq(videos.userId, id))
    await tx.delete(authUsers).where(and(eq(authUsers.id, id), eq(authUsers.id, target.id)))
  })
  return Response.json({ success: true })
}
