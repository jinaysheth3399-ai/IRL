'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { site, waLink, defaultWaMessage } from '@/lib/site';
import { indiaTrips, worldTrips } from '@/lib/destinations';
import { IconWhatsApp, IconPhone, IconPlane, PlanTripButton } from '@/components/ui';

// Route codes read in the ticket voice: every destination departs from KLH.
const navItems: { href: string; label: string; code: string; drawerOnly?: boolean; minor?: boolean }[] = [
  { href: '/', label: 'Home', code: 'KLH' },
  { href: '/india-trips/', label: 'India Trips', code: 'IND' },
  { href: '/world-trips/', label: 'World Trips', code: 'WLD' },
  { href: '/group-tours/', label: 'Group Tours', code: 'GRP' },
  { href: '/how-it-works/', label: 'How It Works', code: 'PLN', drawerOnly: true },
  { href: '/reviews/', label: 'Reviews', code: 'REV' },
  { href: '/about/', label: 'About Us', code: 'IRL' },
  { href: '/contact/', label: 'Contact', code: 'TEL' },
  // For partners, not travellers: last and quieter on desktop.
  { href: '/digital-franchise/', label: 'Partner With Us', code: 'DFP', minor: true },
];

// A trip page lives under /trips/, but the visitor reached it from India Trips
// or World Trips, so that is the menu item it belongs to.
const indiaSlugs = new Set(indiaTrips.map((d) => d.slug));
const worldSlugs = new Set(worldTrips.map((d) => d.slug));

function sectionOf(pathname: string): string {
  const path = pathname.endsWith('/') ? pathname : `${pathname}/`;
  const trip = /^\/trips\/([^/]+)\/$/.exec(path)?.[1];
  if (trip && indiaSlugs.has(trip)) return '/india-trips/';
  if (trip && worldSlugs.has(trip)) return '/world-trips/';
  return path;
}

/** 'page' for the page itself, 'true' for the section a deeper page sits in. */
function currentFor(href: string, pathname: string): 'page' | 'true' | undefined {
  const path = pathname.endsWith('/') ? pathname : `${pathname}/`;
  if (path === href) return 'page';
  if (href !== '/' && sectionOf(path).startsWith(href)) return 'true';
  return undefined;
}

export function Header() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const header = headerRef.current;
    if (!header) return;

    // Everything the header can reach while the menu is open: the bar above the
    // drawer (logo, WhatsApp, the toggle) and the drawer itself. Hidden ones
    // (the desktop nav on a phone) have no layout box and are skipped.
    const reachable = () =>
      Array.from(header.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')).filter(
        (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden',
      );

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        toggleRef.current?.focus();
        return;
      }
      // The page behind is inert, so Tab past the last drawer link would leave
      // the site for the browser's own controls. Wrap round instead.
      if (e.key !== 'Tab') return;
      const items = reachable();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || !header.contains(active))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !header.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    };

    // The drawer hangs from the header, and above the page top the announcement
    // bar pushes the header down. Its height is the room left below the header,
    // so the last line (the opening hours) never runs off the screen. Wide
    // enough for the full nav row, the drawer has no toggle to close it, so it
    // closes itself.
    const wide = window.matchMedia('(min-width: 1024px)');
    const fit = () => {
      if (wide.matches) {
        setOpen(false);
        return;
      }
      header.style.setProperty('--drawer-top', `${Math.max(0, header.getBoundingClientRect().bottom)}px`);
    };

    // The rest of the page sits under the scrim: out of reach for Tab, for a
    // screen reader's reading order and for taps, until the menu closes. Only
    // what this menu made inert is handed back.
    const behind = Array.from(document.body.children).filter(
      (el): el is HTMLElement => el instanceof HTMLElement && el !== header && !el.contains(header) && !el.inert,
    );

    fit();
    behind.forEach((el) => {
      el.inert = true;
    });
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', fit);
    drawerRef.current?.querySelector<HTMLAnchorElement>('a')?.focus();

    return () => {
      behind.forEach((el) => {
        el.inert = false;
      });
      document.body.style.overflow = '';
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', fit);
    };
  }, [open]);

  return (
    <header ref={headerRef} className={`site-header${open ? ' menu-open' : ''}`}>
      <div className="container">
        <div className="bar">
          <Link className="brand" href="/">
            <img className="brand-mark" src="/brand/irl-mark.png" alt={`${site.fullName} (${site.name})`} width={457} height={203} />
            <span className="tag-line">We plan. You travel.</span>
          </Link>

          <nav className="site-nav" aria-label="Main">
            {/* Home is the logo on desktop; the drawer below still lists it. Nine
                links do not fit beside the WhatsApp button at 1220px. */}
            {navItems.filter((item) => item.href !== '/' && !item.drawerOnly).map((item) => (
              <Link key={item.href} href={item.href} className={item.minor ? 'nav-minor' : undefined} aria-current={currentFor(item.href, pathname)}>
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="bar-actions">
            {/* On phones the "Chat With Us" text is hidden and only the icon
                shows, so the link needs a name of its own for screen readers.
                It starts with the visible words, so speech users can still say
                "Chat with us" to press it. */}
            <a
              className="btn btn-wa nav-wa"
              href={waLink(defaultWaMessage)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Chat with us on WhatsApp"
            >
              <IconWhatsApp size={18} />
              <span className="nav-wa-label">Chat With Us</span>
            </a>

            <button
              ref={toggleRef}
              type="button"
              className="nav-toggle"
              aria-expanded={open}
              aria-controls="site-menu"
              onClick={() => setOpen((v) => !v)}
            >
              <span className="nav-toggle-bars" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <span className="sr-only">{open ? 'Close menu' : 'Open menu'}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="nav-scrim" onClick={() => setOpen(false)} aria-hidden="true" />

      {/* A tap on any link closes the drawer, even one to the page already open,
          which would otherwise leave the menu standing over it. */}
      <div
        className="nav-drawer"
        id="site-menu"
        ref={drawerRef}
        onClick={(e) => {
          if ((e.target as HTMLElement).closest('a')) setOpen(false);
        }}
      >
        <nav className="drawer-nav" aria-label="Main menu">
          {navItems.map((item) => {
            const current = currentFor(item.href, pathname);
            return (
              <Link key={item.href} href={item.href} aria-current={current}>
                <span className="drawer-label">{item.label}</span>
                {current ? <IconPlane size={15} /> : null}
                <span className="drawer-code hand">{item.code}</span>
              </Link>
            );
          })}
        </nav>

        {/* WhatsApp is already in the header bar above, so the drawer offers
            the form instead of a second WhatsApp button. */}
        <div className="drawer-actions">
          <PlanTripButton />
          <a className="drawer-phone" href={site.phoneLink}>
            <IconPhone size={18} />
            {site.phoneDisplay}
          </a>
          <p className="drawer-hours hand">{site.timings}</p>
        </div>
      </div>
    </header>
  );
}
