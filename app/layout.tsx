import { Analytics } from '@vercel/analytics/next'
import { Geist, Geist_Mono } from 'next/font/google'
import type { Metadata, Viewport } from 'next'
import './globals.css'
import { getSiteSettings } from '@/lib/site-settings'
import { ImpersonationBanner } from '@/components/impersonation-banner'
import { AppChrome } from '@/components/app-chrome'
import { JuicyAdsPopunder } from '@/components/juicyads-popunder'

const geist = Geist({ subsets: ['latin'], variable: '--font-geist-sans' })
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono' })

export async function generateMetadata(): Promise<Metadata> {
  try {
    const settings = await getSiteSettings()
    const baseUrl = settings.canonicalUrl || process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL || 'https://cursory.click'
    const metadataBase = new URL(baseUrl.startsWith('http') ? baseUrl : `https://${baseUrl}`)
    const keywords = settings.seoKeywords.split(',').map((keyword) => keyword.trim()).filter(Boolean)
    return {
      metadataBase,
      title: settings.seoTitle,
      description: settings.seoDescription,
      keywords,
      alternates: settings.canonicalUrl ? { canonical: settings.canonicalUrl } : undefined,
      openGraph: {
        type: 'website',
        siteName: settings.projectName,
        title: settings.seoSocialTitle,
        description: settings.seoSocialDescription,
        url: settings.canonicalUrl || undefined,
        images: [{ url: settings.seoImageUrl, width: 1200, height: 630, alt: settings.seoSocialTitle }],
      },
      twitter: {
        card: 'summary_large_image',
        title: settings.seoSocialTitle,
        description: settings.seoSocialDescription,
        images: [{ url: settings.seoImageUrl, alt: settings.seoSocialTitle }],
      },
      icons: { icon: '/icon.svg', apple: '/cursory-mark.png' },
    }
  } catch {
    return { title: 'cursory.click — Stories worth watching', description: 'Discover remarkable stories, follow independent creators, and stream the videos worth your time on cursory.click.', icons: { icon: '/icon.svg', apple: '/cursory-mark.png' } }
  }
}

export const viewport: Viewport = { themeColor: '#0f0f0f' }

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="bg-background">
      <head>
        <meta name="juicyads-site-verification" content="d1767bc6ed8d04d3ab85342048b037d3" />
      </head>
      <body className={`${geist.variable} ${geistMono.variable} font-sans antialiased`}>
        <ImpersonationBanner />
        {children}
        <AppChrome />
        <JuicyAdsPopunder />
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
