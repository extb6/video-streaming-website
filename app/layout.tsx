import { Analytics } from '@vercel/analytics/next'
import { Geist } from 'next/font/google'
import type { Metadata, Viewport } from 'next'
import './globals.css'
import { getSiteSettings } from '@/lib/site-settings'
import { ImpersonationBanner } from '@/components/impersonation-banner'

const geist = Geist({ subsets: ['latin'] })

export async function generateMetadata(): Promise<Metadata> {
  try {
    const settings = await getSiteSettings()
    return { title: `${settings.projectName} — ${settings.tagline}`, description: settings.description }
  } catch {
    return { title: 'Frame — stories worth watching', description: 'Discover stories, save your watch history, and enjoy ad-free viewing with Frame Premium.' }
  }
}

export const viewport: Viewport = { themeColor: '#090d16' }

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" className="bg-background"><body className={`${geist.className} font-sans antialiased`}><ImpersonationBanner />{children}{process.env.NODE_ENV === 'production' && <Analytics />}</body></html>
}
