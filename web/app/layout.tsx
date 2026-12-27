import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';

import { AccountProvider } from '@/components/Account';
import { Frame } from '@/components/Frame';
import { PreferencesProvider } from '@/components/Preferences';
import { accountsReady } from '@/lib/server/db';

import './globals.css';

const archivo = localFont({
  src: '../node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2',
  variable: '--archivo',
  weight: '100 900',
  declarations: [{ prop: 'font-stretch', value: '62% 125%' }],
});
// Letters such as ş, ğ and ā, downloaded only when a name needs them.
const archivoExtended = localFont({
  src: '../node_modules/@fontsource-variable/archivo/files/archivo-latin-ext-standard-normal.woff2',
  variable: '--archivo-extended',
  weight: '100 900',
  preload: false,
  declarations: [
    { prop: 'font-stretch', value: '62% 125%' },
    { prop: 'unicode-range', value: 'U+100-130, U+132-151, U+154-17F, U+18F, U+192, U+1A0-1A1, U+1AF-1B0, U+1E24-1E6D, U+1E80-1E85, U+20A8-20A9, U+20AB, U+20B9' },
  ],
});

const description = 'Upload your shop’s orders and see who comes back like clockwork, who has missed a few visits, and who is worth a message today.';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000'),
  title: { default: 'Mohar: see which customers have gone quiet', template: '%s | Mohar' },
  description,
  openGraph: { title: 'Every customer has a stamp card. See whose has gone quiet.', description, siteName: 'Mohar', type: 'website' },
  twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = { themeColor: '#F4D2DA' };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${archivo.variable} ${archivoExtended.variable}`}>
      <body>
        <PreferencesProvider>
          <AccountProvider available={accountsReady}>
            <Frame>{children}</Frame>
          </AccountProvider>
        </PreferencesProvider>
      </body>
    </html>
  );
}
