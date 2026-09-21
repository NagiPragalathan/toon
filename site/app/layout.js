import { Caveat, Nunito, Special_Elite } from 'next/font/google';
import ScrollFX from '@/components/fx/ScrollFX';
import TopBar from '@/components/nav/TopBar';
import './globals.css';

/** Handwriting for the margins. */
const hand = Caveat({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-hand',
  display: 'swap',
});

/** The rounded sans everything is set in. */
const body = Nunito({
  subsets: ['latin'],
  weight: ['400', '600', '700', '800', '900'],
  variable: '--font-body',
  display: 'swap',
});

/** Typewriter, for stamps and file names. */
const type = Special_Elite({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-type',
  display: 'swap',
});

const SITE = process.env.NEXT_PUBLIC_SITE_URL || 'https://toon-pets.vercel.app';

export const metadata = {
  metadataBase: new URL(SITE),
  title: 'Toon - pets that live on your desktop',
  description:
    'Cute animated desktop pets that walk, sit, sleep, climb the walls and get thrown around your screens. Free, for Windows, macOS and Linux.',
  keywords: ['desktop pet', 'shimeji', 'desktop buddy', 'screen mate', 'sprite sheet', 'free'],
  authors: [{ name: 'nagipragalathan' }],
  openGraph: {
    type: 'website',
    url: SITE,
    title: 'Toon - pets that live on your desktop',
    description:
      'They walk about, sleep, climb the walls and can be picked up and thrown. Free for Windows, macOS and Linux.',
    siteName: 'Toon',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Toon - pets that live on your desktop',
    description:
      'They walk about, sleep, climb the walls and can be picked up and thrown. Free for Windows, macOS and Linux.',
  },
};

export const viewport = {
  themeColor: '#f7f0e1',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${hand.variable} ${body.variable} ${type.variable}`}>
      <body id="top">
        <TopBar />
        {children}
        <ScrollFX />
      </body>
    </html>
  );
}
