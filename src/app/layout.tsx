import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Sans_Arabic } from 'next/font/google';
import type { ReactNode } from 'react';
import { Providers } from '@/components/providers';
import { BASE_PATH } from '@/lib/base-path';
import './globals.css';

// Arabic-first typeface with matching Latin glyphs (self-hosted by next/font at build time).
const plex = IBM_Plex_Sans_Arabic({ subsets: ['arabic', 'latin'], weight: ['400', '500', '600', '700'], display: 'swap', variable: '--font-plex-arabic' });

export const metadata: Metadata = {
  applicationName: 'المهام اليومية',
  title: { default: 'المهام اليومية · Daily Tasks — Demo', template: '%s · المهام اليومية' },
  description: 'نسخة تجريبية تفاعلية لمنصة إدارة المهام — Interactive demo of the Daily Tasks management platform (fictional data).',
  icons: {
    icon: [
      { url: `${BASE_PATH}/icon.svg`, type: 'image/svg+xml' },
      { url: `${BASE_PATH}/favicon-32.png`, sizes: '32x32', type: 'image/png' },
    ],
    apple: [{ url: `${BASE_PATH}/apple-touch-icon.png`, sizes: '180x180', type: 'image/png' }],
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#c0903d',
  colorScheme: 'light',
};

// Static site: Arabic is the default; a saved English choice is applied before first paint.
const localeScript = `try{var l=localStorage.getItem('dt_locale');if(l==='en'){document.documentElement.lang='en';document.documentElement.dir='ltr'}}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={plex.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: localeScript }} />
      </head>
      <body className="antialiased">
        <Providers locale="ar">{children}</Providers>
      </body>
    </html>
  );
}
