import { getPublishedAnnouncements } from '@/lib/announcements'

export async function GET() {
  try {
    const announcements = await getPublishedAnnouncements()
    return Response.json({ announcements }, { headers: { 'Cache-Control': 'private, no-store' } })
  } catch (error) {
    console.error('Could not load announcements', error)
    return Response.json({ error: 'Announcements are temporarily unavailable.' }, { status: 503, headers: { 'Cache-Control': 'private, no-store' } })
  }
}
