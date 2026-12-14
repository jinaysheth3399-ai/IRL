import Link from 'next/link';
import { site, waLink, defaultWaMessage } from '@/lib/site';
import { announcements } from '@/lib/content';
import { IconPhone } from '@/components/ui';

export function AnnouncementBar() {
  return (
    <div className="announce" role="status">
      <span>
        <Link href="/group-tours/">{announcements[0]}</Link>
      </span>
      <span>{announcements[1]}</span>
    </div>
  );
}

// Read down each column: trips and planning first, then the company. The
// partner page is last and named as it is in the header menu.
const footerLinks: { href: string; label: string }[] = [
  { href: '/india-trips/', label: 'India Trips' },
  { href: '/world-trips/', label: 'World Trips' },
  { href: '/group-tours/', label: 'Group Tours' },
  { href: '/plan-my-trip/', label: 'Plan My Trip' },
  { href: '/how-it-works/', label: 'How It Works' },
  { href: '/why-us/', label: 'Why Book With Us' },
  { href: '/reviews/', label: 'Reviews' },
  { href: '/about/', label: 'About Us' },
  { href: '/faq/', label: 'FAQ' },
  { href: '/contact/', label: 'Contact' },
  { href: '/digital-franchise/', label: 'Partner With Us' },
];

// The site is a static export, so this is the year of the build.
const year = new Date().getFullYear();

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <img className="brand-mark brand-mark-footer" src="/brand/irl-mark.png" alt={`${site.fullName} (${site.name})`} width={457} height={203} />
            <p className="hand footer-tagline">We plan. You travel.</p>
            <p className="footer-blurb">Holiday packages from Kolhapur to all of India and the world.</p>
            <a className="footer-phone" href={site.phoneLink}>
              <IconPhone size={20} /> {site.phoneDisplay}
            </a>
            <p className="footer-contact">
              <a href={waLink(defaultWaMessage)} target="_blank" rel="noopener noreferrer">
                WhatsApp us
              </a>
              <span aria-hidden="true">·</span>
              <a href={`mailto:${site.email}`}>{site.email}</a>
            </p>
          </div>
          <div>
            <h2 className="footer-head">Visit us</h2>
            <p>{site.address}</p>
            <p>
              <a className="footer-link" href={site.google.profile} target="_blank" rel="noopener noreferrer">
                Open in Google Maps
              </a>
            </p>
            <p>{site.timings}</p>
            <h2 className="footer-head footer-follow">Follow us</h2>
            <p>
              <a className="footer-link" href={site.instagram} target="_blank" rel="noopener noreferrer">
                {site.instagramHandle} on Instagram
              </a>
            </p>
          </div>
          <nav aria-label="Footer">
            <h2 className="footer-head">Quick links</h2>
            <ul className="footer-links">
              {footerLinks.map((l) => (
                <li key={l.href}>
                  <Link href={l.href}>{l.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <p className="footer-bottom">{site.bottomLine}</p>
        {/* Six trip photos are Creative Commons images whose licences ask for
            the photographer's name. The names live on /credits/, one quiet link
            here, rather than a source line under every photo (owner, 2026-12-15). */}
        <p className="footer-copy hand">
          © {year} {site.fullName} ({site.name})<span aria-hidden="true"> · </span>
          <Link href="/credits/">Photo credits</Link>
        </p>
      </div>
    </footer>
  );
}
