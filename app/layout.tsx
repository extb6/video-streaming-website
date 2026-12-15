import { Analytics } from '@vercel/analytics/next'
import { Geist, Geist_Mono } from 'next/font/google'
import type { Metadata, Viewport } from 'next'
import './globals.css'
import { getSiteSettings } from '@/lib/site-settings'
import { ImpersonationBanner } from '@/components/impersonation-banner'
import { AppChrome } from '@/components/app-chrome'

const geist = Geist({ subsets: ['latin'], variable: '--font-geist-sans' })
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono' })

export async function generateMetadata(): Promise<Metadata> {
  try {
    const settings = await getSiteSettings()
    return { title: `${settings.projectName} — ${settings.tagline}`, description: settings.description, icons: { icon: '/icon.svg', apple: '/cursory-mark.png' } }
  } catch {
    return { title: 'cursory.click — stories worth watching', description: 'Discover stories, save your watch history, and enjoy ad-free viewing with cursory.click Premium.', icons: { icon: '/icon.svg', apple: '/cursory-mark.png' } }
  }
}

export const viewport: Viewport = { themeColor: '#0f0f0f' }

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" className="bg-background"><body className={`${geist.variable} ${geistMono.variable} font-sans antialiased`}><ImpersonationBanner />{children}<AppChrome />{process.env.NODE_ENV === 'production' && <Analytics />}</body></html>
}
