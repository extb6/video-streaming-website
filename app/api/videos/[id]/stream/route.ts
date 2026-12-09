import { get } from '@vercel/blob'
import { and, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { videos } from '@/lib/videos'

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const [video] = await db.select().from(videos).where(and(eq(videos.id, id), eq(videos.published, true))).limit(1)
  if (!video) return new Response('Not found', { status: 404 })
  const range = request.headers.get('range')
  if (range && !/^bytes=\d+-\d*$/.test(range)) return new Response('Invalid range', { status: 416 })
  try {
    const result = await get(video.blobPath, { access: 'private', headers: range ? { Range: range } : undefined })
    if (!result || result.statusCode !== 200) return new Response('Not found', { status: 404 })
    const responseHeaders = new Headers({ 'Content-Type': video.mimeType, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'public, max-age=3600', 'Accept-Ranges': 'bytes' })
    for (const name of ['content-length', 'content-range', 'etag']) { const value = result.headers.get(name); if (value) responseHeaders.set(name, value) }
    return new Response(result.stream, { status: result.headers.has('content-range') ? 206 : 200, headers: responseHeaders })
  } catch (error) { console.error('Video streaming failed', error); return new Response('Video unavailable', { status: range ? 416 : 503 }) }
}
