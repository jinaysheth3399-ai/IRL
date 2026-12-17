import type { Metadata } from 'next';
import { Archivo, Chivo_Mono, Mukta } from 'next/font/google';
import './globals.css';
// Area styles, one file per part of the site, after the base so they can
// refine it. Order among them does not matter: they style different things.
import './styles/chrome.css';
import './styles/visit.css';
import './styles/home.css';
import './styles/trip.css';
import './styles/group-tours.css';
import './styles/pages.css';
import { site, siteUrl } from '@/lib/site';
import { AnnouncementBar, Footer } from '@/components/chrome';
import { Header } from '@/components/site-header';
import { SiteLoader } from '@/components/loader';
import { VisitLayer } from '@/components/visit';
import Script from 'next/script';

// Analytics tags load only when their ID is set in the host's environment
// (see .env.example). The action hooks in lib/track.ts are already wired, so
// adding an ID is the whole installation.
const GA_ID = process.env.NEXT_PUBLIC_GA_ID;
const ADS_ID = process.env.NEXT_PUBLIC_GOOGLE_ADS_ID;
const PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID;

const display = Archivo({
  weight: ['600', '800', '900'],
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
});

const hand = Chivo_Mono({
  weight: ['400', '700'],
  subsets: ['latin'],
  variable: '--font-hand',
  display: 'swap',
});

const body = Mukta({
  weight: ['400', '500', '600', '700'],
  subsets: ['latin'],
  variable: '--font-body',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    // Under 60 characters so it survives the SERP uncut; city and category first.
    default: 'Travel Agency in Kolhapur for India and World Trips | IRL',
    template: '%s | IRL',
  },
  description:
    "Kolhapur's own travel company. Kashmir, Kerala, Dubai, Bali and more. Tell us where and when, and we plan your trip. WhatsApp us today.",
  // './' resolves per page, so every route canonicalises to its own apex URL
  // (www 308s here; Vercel previews would otherwise index as duplicates).
  alternates: { canonical: './' },
  // The default for any page that sets no openGraph of its own; pages that do
  // set one go through pageOpenGraph (lib/seo.ts) with the same fields. The
  // url resolves like the canonical: the home URL on the home page, and each
  // page's own URL elsewhere, never every page claiming to be the home page.
  openGraph: {
    type: 'website',
    siteName: site.fullName,
    locale: 'en_IN',
    url: './',
    images: ['/photos/hero.jpg'],
  },
  twitter: { card: 'summary_large_image' },
};

// Real facts only: address, hours, logo, phone and email are owner-confirmed.
// sameAs lists the real profiles only: the Google Business Profile and
// Instagram, the one social account IRL has. A fabricated profile is worse than
// a short list. The full name matches the Google profile so Google can tie the
// two together; the short form IRL is the one alias.
const agencyJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'TravelAgency',
  // One id for the business, so every page's markup can point at the same entity.
  '@id': `${siteUrl}/#agency`,
  name: site.fullName,
  founder: { '@type': 'Person', '@id': `${siteUrl}/about/#founder`, name: 'Koustubh Rajepandhare' },
  // One plain sentence of what IRL is. Without it, an AI tool guessed from the
  // name alone ("a trekking and camping community", Gemini, 14 Dec 2026).
  description:
    'In Real Life (IRL) is a travel agency in Kolhapur, Maharashtra. It plans custom holidays across India and abroad, and offers group tours with fixed dates, most with flights from Mumbai.',
  areaServed: [
    { '@type': 'City', name: 'Kolhapur' },
    { '@type': 'State', name: 'Maharashtra' },
    { '@type': 'Country', name: 'India' },
  ],
  alternateName: site.name,
  url: siteUrl,
  image: `${siteUrl}/brand/irl-lockup.png`,
  slogan: site.tagline,
  telephone: '+919324601955',
  email: site.email,
  address: {
    '@type': 'PostalAddress',
    streetAddress: '334, Office No. 2A, 2nd Floor, Trade Center, Station Road',
    addressLocality: 'Kolhapur',
    addressRegion: 'Maharashtra',
    postalCode: '416001',
    addressCountry: 'IN',
  },
  geo: { '@type': 'GeoCoordinates', latitude: site.google.lat, longitude: site.google.lng },
  hasMap: site.google.profile,
  sameAs: [site.google.profile, site.instagram],
  openingHoursSpecification: {
    '@type': 'OpeningHoursSpecification',
    dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    opens: '10:00',
    closes: '19:00',
  },
};

const websiteJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': `${siteUrl}/#website`,
  url: siteUrl,
  name: site.fullName,
  alternateName: site.name,
  inLanguage: 'en-IN',
  publisher: { '@id': `${siteUrl}/#agency` },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${hand.variable} ${body.variable}`}
      suppressHydrationWarning
    >
      <body>
        {/* The first stop for a keyboard: past the announcement and the menu
            straight to the page. Hidden until it has focus. */}
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        {/* In the initial server-rendered HTML, as structured-data guidance
            requires; escaped so nothing in the data can close the script tag. */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify([agencyJsonLd, websiteJsonLd]).replace(/</g, '\\u003c') }}
        />
        {/* Runs before first paint: a repeat visitor in the same session must never
            see a flash of the intro before React can take it down. */}
        <script
          dangerouslySetInnerHTML={{
            // The intro is for someone who came to see IRL: a direct visit to the
            // home page. Anyone arriving from an ad, a search result, a shared
            // link or straight onto an inner page gets the page at once.
            __html: `try{var s=sessionStorage,l=location,r=document.referrer;if(!s.getItem('irl-loader-seen')&&(l.pathname!=='/'||/[?&](utm_|gclid|gbraid|wbraid|gad_|fbclid|msclkid)/.test(l.search)||(r&&r.indexOf(l.host)<0)))s.setItem('irl-loader-seen','1');if(s.getItem('irl-loader-seen'))document.documentElement.setAttribute('data-loader-seen','')}catch(e){}`,
          }}
        />
        {/* Without JS the loader can never dismiss itself, so it must not exist. */}
        <noscript>
          <style>{`.site-loader{display:none!important}`}</style>
        </noscript>
        <SiteLoader />
        <AnnouncementBar />
        <Header />
        <main id="main" tabIndex={-1}>
          {children}
        </main>
        <Footer />
        <VisitLayer />
        {GA_ID || ADS_ID ? (
          <>
            <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID ?? ADS_ID}`} strategy="afterInteractive" />
            <Script id="gtag-init" strategy="afterInteractive">
              {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());${
                GA_ID ? `gtag('config','${GA_ID}');` : ''
              }${ADS_ID ? `gtag('config','${ADS_ID}');` : ''}`}
            </Script>
          </>
        ) : null}
        {PIXEL_ID ? (
          <Script id="meta-pixel" strategy="afterInteractive">
            {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${PIXEL_ID}');fbq('track','PageView');`}
          </Script>
        ) : null}
      </body>
    </html>
  );
}
