import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Analytics } from '@vercel/analytics/next';
import { site } from '@/lib/content';

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: 'CTS Coaching — City to Summit | Coaching Trail Scientifique',
  description:
    'Coaching trail 100% individualisé à distance par des kinésithérapeutes du sport. Juliette (Annecy) & Romain (Rennes), kinés sur l’UTMB Mont-Blanc. 89€/mois sans engagement.',
  keywords: [
    'coaching trail',
    'coach trail Rennes',
    'kinésithérapeute du sport',
    'préparation UTMB',
    'trail running',
    'CTS Coaching',
    'Juliette Vinot',
    'Romain Leterme',
  ],
  authors: [{ name: 'CTS Coaching' }],
  creator: 'CTS Coaching',
  publisher: 'CTS Coaching',
  alternates: { canonical: site.url },
  openGraph: {
    type: 'website',
    locale: 'fr_FR',
    url: site.url,
    siteName: 'CTS Coaching',
    title: 'CTS Coaching — City to Summit',
    description:
      'Coaching trail scientifique pour traileurs citadins. Atteins tes sommets, par des kinés sur l’UTMB Mont-Blanc.',
    images: [
      {
        url: '/photos/DSC_8334.jpg',
        width: 1200,
        height: 630,
        alt: 'CTS Coaching — Coaching trail scientifique',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'CTS Coaching — City to Summit',
    description:
      'Coaching trail scientifique pour traileurs citadins. Atteins tes sommets, par des kinés sur l’UTMB Mont-Blanc.',
    images: ['/photos/DSC_8334.jpg'],
  },
  robots: { index: true, follow: true },
  icons: { icon: '/logo/cts-logo-rond-blanc.png', apple: '/pwa/apple-touch-icon.png' },
};

export const viewport: Viewport = {
  themeColor: '#2F2D4E',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // data-scroll-behavior : Next 16 coupe le défilement doux pendant un changement de page
    // (sinon une page de l'app s'ouvre en glissant) et le garde pour les ancres du site.
    // suppressHydrationWarning : les navigateurs ajoutent leurs propres attributs à <html> avant
    // que React démarre (Chrome sur iPhone : __gcrremoteframetoken) ; ce n'est pas une erreur.
    <html lang="fr" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        {/* La police du site, rangée dans public/polices (app/globals.css) : chargée tout de suite. */}
        <link rel="preload" href="/polices/montserrat-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      </head>
      <body className="font-sans antialiased">
        {children}
        {/* Les visites par page (CTS_LANCEMENT_CADRAGE.md dans le dépôt du moteur, L4) : sans cookie ; à activer
            dans Vercel (projet › Analytics). */}
        <Analytics />
      </body>
    </html>
  );
}
