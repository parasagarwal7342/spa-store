import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import { CartProvider } from '@/components/cart-context';
import { SITE, jsonLd } from '@/lib/site';

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: 'SPA Enterprise – National Geographic Bags & Shraddha Jewellery, Delhi', template: '%s | SPA Enterprise' },
  description: SITE.description,
  icons: { icon: '/logo.png' },
  openGraph: { type: 'website', siteName: SITE.shortName, locale: 'en_IN', images: ['/natgeo_branding.png'] },
  twitter: { card: 'summary_large_image' },
};

// Inter Tight and Marcellus (SIL Open Font License, see fonts/OFL-*.txt) for the homepage.
const grotesk = localFont({
  src: [
    { path: './fonts/inter-tight-latin-400-normal.woff2', weight: '400' },
    { path: './fonts/inter-tight-latin-500-normal.woff2', weight: '500' },
    { path: './fonts/inter-tight-latin-800-normal.woff2', weight: '800' },
  ],
  variable: '--font-grotesk', display: 'swap',
});
const display = localFont({ src: './fonts/marcellus-latin-400-normal.woff', variable: '--font-display', display: 'swap' });

export const viewport: Viewport = { themeColor: '#14161b' };

const storeJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Store',
  name: SITE.name,
  url: SITE.url,
  logo: `${SITE.url}/logo.png`,
  telephone: SITE.phone,
  email: SITE.email,
  address: { '@type': 'PostalAddress', streetAddress: '53-B, Block-C, Gali No. 1, Karala, Rama Vihar', addressLocality: 'Delhi', postalCode: '110081', addressCountry: 'IN' },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${display.variable} ${grotesk.variable}`}>
      <body className="flex min-h-screen flex-col">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(storeJsonLd) }} />
        <CartProvider>{children}</CartProvider>
      </body>
    </html>
  );
}
