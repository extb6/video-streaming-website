import { count, eq, sql } from 'drizzle-orm'
import { authorizeMutation } from '@/lib/access'
import { getAdminUser } from '@/lib/admin-auth'
import { db } from '@/lib/db'
import { videoCategories } from '@/lib/admin-schema'
import { videos } from '@/lib/videos'

export async function GET(request: Request) {
  if (!(await getAdminUser(request))) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const categories = await db.select({ name: videoCategories.name, createdAt: videoCategories.createdAt }).from(videoCategories).orderBy(videoCategories.name)
  return Response.json({ categories: categories.map((category) => ({ ...category, createdAt: category.createdAt.toISOString() })) }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(request: Request) {
  if (!(await authorizeMutation(request))) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  let input: unknown
  try { input = await request.json() } catch { return Response.json({ error: 'Invalid request' }, { status: 400 }) }
  const name = input && typeof input === 'object' && !Array.isArray(input) ? (input as Record<string, unknown>).name : null
  if (typeof name !== 'string' || !/^[\p{L}\p{N}][\p{L}\p{N}\p{M}&' -]{0,31}$/u.test(name.trim())) return Response.json({ error: 'Use 1–32 letters, numbers, spaces, apostrophes, ampersands, or hyphens.' }, { status: 400 })
  const normalized = name.trim().replace(/\s+/g, ' ')
  const [duplicate] = await db.select({ name: videoCategories.name }).from(videoCategories).where(sql`lower(${videoCategories.name}) = lower(${normalized})`).limit(1)
  if (duplicate) return Response.json({ error: 'That category already exists.' }, { status: 409 })
  try {
    await db.insert(videoCategories).values({ name: normalized })
  } catch (error) {
    console.error('Could not add video category', error)
    return Response.json({ error: 'Could not add category. It may already exist.' }, { status: 409 })
  }
  return Response.json({ success: true, name: normalized }, { status: 201 })
}

export async function DELETE(request: Request) {
  if (!(await authorizeMutation(request))) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  let input: unknown
  try { input = await request.json() } catch { return Response.json({ error: 'Invalid request' }, { status: 400 }) }
  const name = input && typeof input === 'object' && !Array.isArray(input) ? (input as Record<string, unknown>).name : null
  if (typeof name !== 'string' || name.length > 32) return Response.json({ error: 'Choose a valid category.' }, { status: 400 })
  const result = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('frame-video-categories'))`)
    const [usage] = await tx.select({ value: count() }).from(videos).where(eq(videos.category, name))
    if (usage.value > 0) return { kind: 'in-use' as const, count: usage.value }
    const [total] = await tx.select({ value: count() }).from(videoCategories)
    if (total.value <= 1) return { kind: 'last' as const }
    const [removed] = await tx.delete(videoCategories).where(eq(videoCategories.name, name)).returning({ name: videoCategories.name })
    return removed ? { kind: 'removed' as const } : { kind: 'missing' as const }
  })
  if (result.kind === 'in-use') return Response.json({ error: `Move or delete the ${result.count} video${result.count === 1 ? '' : 's'} using this category first.` }, { status: 409 })
  if (result.kind === 'last') return Response.json({ error: 'Keep at least one video category.' }, { status: 409 })
  if (result.kind === 'missing') return Response.json({ error: 'Category not found.' }, { status: 404 })
  return Response.json({ success: true })
}
