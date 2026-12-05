import type { Metadata } from 'next';
import Link from 'next/link';
import { IconPlane, WaButton } from '@/components/ui';
import { site, defaultWaMessage } from '@/lib/site';

// Served for every address the site does not have (out/404.html). It replaces
// Next's stock page, whose inline black-on-white styles hid its own message on
// the night ground and turned the footer text black.
export const metadata: Metadata = {
  title: 'Page not found',
  description: 'This page is not on the IRL site. Find India trips, world trips and group tours from Kolhapur instead.',
  // No canonical and no og:url: the layout's './' would name a page that does
  // not exist (/_not-found/). Next marks the page noindex on its own.
  alternates: null,
  openGraph: {
    type: 'website',
    siteName: site.fullName,
    locale: 'en_IN',
  },
};

// The ways on, in the order of the menu, with the menu's route codes.
const routes = [
  { href: '/india-trips/', label: 'India Trips', code: 'IND' },
  { href: '/world-trips/', label: 'World Trips', code: 'WLD' },
  { href: '/group-tours/', label: 'Group Tours', code: 'GRP' },
];

export default function NotFound() {
  return (
    <section className="section nf">
      <div className="container">
        <p className="hand nf-code">
          KLH <IconPlane size={14} /> Error 404
        </p>
        <h1>We could not find this page.</h1>
        <p className="nf-lead">The link may be old, or the address may have a small typo. Here is where to go instead.</p>
        <div className="nf-actions">
          <Link className="btn btn-primary" href="/">
            Go to the Home Page
          </Link>
          <WaButton message={defaultWaMessage}>Ask Us on WhatsApp</WaButton>
        </div>
        <h2 className="nf-sub">Or look through our trips</h2>
        <nav className="nf-routes" aria-label="Trips">
          {routes.map((r) => (
            <Link key={r.href} href={r.href}>
              <span>{r.label}</span>
              <span className="hand nf-route-code">{r.code}</span>
            </Link>
          ))}
        </nav>
      </div>
    </section>
  );
}
