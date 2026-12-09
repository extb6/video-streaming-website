import { and, eq } from 'drizzle-orm'
import { notFound } from 'next/navigation'
import { db } from '@/lib/db'
import { videos } from '@/lib/videos'

export default async function WatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const [video] = await db.select({ id: videos.id, title: videos.title, description: videos.description, category: videos.category }).from(videos).where(and(eq(videos.id, id), eq(videos.published, true))).limit(1)
  if (!video) notFound()
  return <main className="watch-page"><a className="back-link" href="/">← Back to discover</a><video className="watch-player" controls preload="metadata" src={`/api/videos/${video.id}/stream`}>Your browser does not support video playback.</video><div className="watch-details"><span className="section-kicker">{video.category}</span><h1>{video.title}</h1><p>{video.description}</p></div></main>
}
