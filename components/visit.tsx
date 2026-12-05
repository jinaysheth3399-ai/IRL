'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { site, waLink, defaultWaMessage } from '@/lib/site';
import { IconChevron, IconPhone, IconPlane, IconWhatsApp } from '@/components/ui';
import { EnquiryForm, TicketLine, readEnquiryQuery, type TourPick } from '@/components/enquiry-form';
import { rememberAdSource, track } from '@/lib/track';
// Titles only (a few hundred bytes); the enquiry form already carries them.
import groupTourNames from '@/data/fixed-departure-names.json';

type Preset = TourPick & { destination?: string; nights?: number; kind?: 'group' };
/** `short` stands in on a narrow screen where `text` would be cut off. */
type NudgeCopy = { text: string; short: string; go: string; group: boolean };

const NUDGE_KEY = 'irl-nudge-until';
const NUDGE_AFTER_MS = 45000;
const NUDGE_SCROLL = 0.55;
const NUDGE_REST_DAYS = 7;

/** Pages that already are a form, or speak to partners, not travellers. */
const QUIET = ['/plan-my-trip/', '/contact/', '/digital-franchise/'];

/** A group tour page. Lets the static HTML carry the right bar label before the page's marker can be read. */
const GROUP_PAGE = /^\/group-tours\/[^/]+\/?$/;

/** What the current page is about, read from the marker a trip or tour page leaves on its h1. */
function pagePreset(): Preset {
  const el = document.querySelector<HTMLElement>('[data-enquiry-destination]');
  if (!el) return {};
  const nights = Number(el.dataset.enquiryNights);
  return {
    destination: el.dataset.enquiryDestination,
    nights: Number.isInteger(nights) && nights > 0 ? nights : undefined,
    kind: el.dataset.enquiryKind === 'group' ? 'group' : undefined,
  };
}

/**
 * The basis a group tour page states for its fares ("twin sharing, flights from
 * Mumbai included"), so a tapped price never shows without it. Read from a
 * data-enquiry-basis marker when the page has one, else from the hero's fare
 * line ("On twin sharing, ..."). Only for the tour the page is about; the form
 * falls back to "twin sharing", which every group tour fare is on.
 */
function pageBasis(destination: string | undefined): string | undefined {
  const el = document.querySelector<HTMLElement>('[data-enquiry-destination]');
  if (!el || !destination || el.dataset.enquiryDestination !== destination) return undefined;
  const marked = el.dataset.enquiryBasis?.trim();
  if (marked) return marked;
  const text = document.querySelector('.fd-hero-fare .fare-basis')?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  const m = /^On (twin sharing\b.{0,80})$/i.exec(text);
  return m ? m[1].replace(/\.$/, '') : undefined;
}

/** The later prompt's words. A group tour already shows its price, so there the ask is a seat. */
function nudgeCopy(p: Preset): NudgeCopy {
  if (p.kind === 'group' && p.destination) {
    return { text: `Seats are limited on ${p.destination}.`, short: 'Seats are limited.', go: 'Check your date', group: true };
  }
  if (p.destination) return { text: `Want the price for ${p.destination}?`, short: 'Want the price?', go: 'Ask us', group: false };
  return { text: 'Want a price for your trip?', short: 'Want a price?', go: 'Ask us', group: false };
}

function nudgeResting(): boolean {
  try {
    return Number(localStorage.getItem(NUDGE_KEY) ?? 0) > Date.now();
  } catch {
    // No storage, no way to keep the weekly promise: stay quiet.
    return true;
  }
}

function restNudge(): void {
  try {
    localStorage.setItem(NUDGE_KEY, String(Date.now() + NUDGE_REST_DAYS * 86400000));
  } catch {
    // Without storage it may show again next visit; that is acceptable.
  }
}

/**
 * Everything that follows a visitor around the site:
 *  - remembers which ad brought them and reports WhatsApp taps and calls;
 *  - the phone action bar (Call, WhatsApp, Get Price or Book My Seat), always in reach;
 *  - the request sheet, which opens over the page instead of sending the
 *    visitor to a separate form page;
 *  - one slim prompt later in the visit, at most once a week, which steps
 *    aside for the footer, the menu and any card that already asks.
 */
export function VisitLayer() {
  const pathname = usePathname();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const nudgeRef = useRef<HTMLElement>(null);
  const [preset, setPreset] = useState<Preset | null>(null);
  const [opened, setOpened] = useState(0);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [group, setGroup] = useState(() => GROUP_PAGE.test(pathname));
  const [nudge, setNudge] = useState<NudgeCopy | null>(null);
  // Something the visitor is reading or using is where the prompt would sit.
  const [away, setAway] = useState(true);
  const seen = useRef(false);
  const quiet = QUIET.includes(pathname);

  const open = useCallback((p: Preset, from: string) => {
    setPreset(p);
    setOpened((n) => n + 1);
    // Asked once is enough: no later prompt on this page or for the next week.
    setNudge(null);
    restNudge();
    track('price_form_open', { from, destination: p.destination });
    // After the state above has rendered the form for this preset.
    requestAnimationFrame(() => {
      const d = dialogRef.current;
      if (d && !d.open) {
        d.showModal();
        setSheetOpen(true);
      }
    });
  }, []);

  const close = useCallback(() => dialogRef.current?.close(), []);

  useEffect(() => {
    rememberAdSource();
  }, []);

  // The sheet belongs to the page it was opened on. A link inside it (the
  // thank-you's reviews link) or any other move to a new page closes it.
  useEffect(() => {
    dialogRef.current?.close();
  }, [pathname]);

  // Back and Forward close it too, before the router swaps the page under it,
  // so it never shows one page's request over another page.
  useEffect(() => {
    window.addEventListener('popstate', close);
    return () => window.removeEventListener('popstate', close);
  }, [close]);

  // The page's own marker is the truth; the address only guessed for the first paint.
  useEffect(() => {
    setGroup(pagePreset().kind === 'group');
  }, [pathname]);

  // One listener for the whole site: count the contact taps, and turn every
  // "request pricing" link into the sheet. The links keep their real address,
  // so they still work if this script has not loaded.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a');
      if (!a) return;
      const href = a.getAttribute('href') ?? '';
      if (href.startsWith('https://wa.me/')) track('whatsapp_click', { page: window.location.pathname });
      else if (href.startsWith('tel:')) track('phone_click', { page: window.location.pathname });
      else if (href.startsWith('/plan-my-trip/?') && !e.metaKey && !e.ctrlKey && !e.shiftKey && e.button === 0) {
        const q = readEnquiryQuery(new URLSearchParams(href.slice(href.indexOf('?') + 1)));
        if (!q.destination) return;
        e.preventDefault();
        const page = pagePreset();
        const seat = (page.kind === 'group' && page.destination === q.destination) || groupTourNames.includes(q.destination);
        open({ ...q, kind: seat ? 'group' : undefined, basis: q.price ? pageBasis(q.destination) : undefined }, 'button');
      }
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [open]);

  // With the keyboard up, a phone shows only part of the page. Fit the sheet to
  // the part still visible, so its pinned submit row sits above the keyboard.
  useEffect(() => {
    const d = dialogRef.current;
    const vv = window.visualViewport;
    if (!sheetOpen || !d || !vv) return;
    const fit = () => {
      if (Math.abs(vv.scale - 1) > 0.01) {
        // Pinch zoom, not a keyboard: leave the sheet as it is.
        d.style.removeProperty('--vv-h');
        d.style.removeProperty('--vv-gap');
        return;
      }
      d.style.setProperty('--vv-h', `${Math.round(vv.height)}px`);
      d.style.setProperty('--vv-gap', `${Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop))}px`);
    };
    fit();
    vv.addEventListener('resize', fit);
    vv.addEventListener('scroll', fit);
    return () => {
      vv.removeEventListener('resize', fit);
      vv.removeEventListener('scroll', fit);
      d.style.removeProperty('--vv-h');
      d.style.removeProperty('--vv-gap');
    };
  }, [sheetOpen]);

  // The later prompt is armed by time on page or depth of scroll, whichever comes first.
  useEffect(() => {
    setNudge(null);
    seen.current = false;
    if (quiet || nudgeResting()) return;
    let done = false;
    const arm = () => {
      if (done) return;
      done = true;
      if (nudgeResting() || dialogRef.current?.open) return;
      setAway(true);
      setNudge(nudgeCopy(pagePreset()));
    };
    const timer = window.setTimeout(arm, NUDGE_AFTER_MS);
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (max > 600 && window.scrollY / max > NUDGE_SCROLL) arm();
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      done = true;
      window.clearTimeout(timer);
      window.removeEventListener('scroll', onScroll);
    };
  }, [pathname, quiet]);

  // Once armed, it shows only while nothing it would cover matters more: the
  // footer, the open menu, the sheet, or a card that already asks. It leaves for
  // good once the visitor has scrolled on about a screen past it.
  const armed = nudge !== null;
  useEffect(() => {
    if (!armed) return;
    const header = document.querySelector('.site-header');
    const bar = document.querySelector('.cta-bar');
    let frame = 0;
    let last = window.scrollY;
    let travelled = 0;
    // The full wording unless the screen would cut it off. A data attribute,
    // because React owns the class list.
    const measure = () => {
      const n = nudgeRef.current;
      const t = n?.querySelector<HTMLElement>('.nudge-text');
      if (!n || !t) return;
      delete n.dataset.tight;
      if (t.scrollWidth > t.clientWidth + 1) n.dataset.tight = '';
    };
    const check = () => {
      frame = 0;
      // On phones the bar covers the bottom of the screen; what is behind it is
      // not in view, and the prompt sits right on top of it.
      const barHeight = bar?.getBoundingClientRect().height ?? 0;
      nudgeRef.current?.style.setProperty('--bar-h', `${barHeight}px`);
      const bottom = window.innerHeight - barHeight;
      const inView = (el: Element) => {
        const r = el.getBoundingClientRect();
        return r.height > 0 && r.top < bottom && r.bottom > 0;
      };
      const asking = Array.from(document.querySelectorAll('.site-footer, .note')).some(
        (el) => (el.classList.contains('site-footer') || el.querySelector('.btn') !== null) && inView(el),
      );
      // A group tour's date list is the very thing the prompt points to, and its
      // chips each ask already. A hidden plan's list measures zero, so only the
      // plan on screen counts.
      const dates = Array.from(document.querySelectorAll('#dates .fd-months')).some(inView);
      // The trip page's summary card sticks to the side of the screen with its
      // own price and WhatsApp buttons. On a short laptop window its bottom
      // reaches the prompt's corner, so the prompt waits while they would meet.
      const n = nudgeRef.current?.getBoundingClientRect();
      const pass = document.querySelector('.trip-pass')?.getBoundingClientRect();
      const meets =
        !!n &&
        !!pass &&
        pass.height > 0 &&
        // 16px of air, which also covers the 12px the prompt drops while away.
        pass.bottom + 16 > n.top &&
        pass.top < n.bottom &&
        pass.left < n.right &&
        pass.right > n.left;
      setAway(asking || dates || meets || !!header?.classList.contains('menu-open') || !!dialogRef.current?.open);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };
    const onScroll = () => {
      if (seen.current) {
        travelled += Math.abs(window.scrollY - last);
        if (travelled > window.innerHeight) {
          setNudge(null);
          return;
        }
      }
      last = window.scrollY;
      schedule();
    };
    const onResize = () => {
      measure();
      schedule();
    };
    measure();
    check();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    const menu = new MutationObserver(schedule);
    if (header) menu.observe(header, { attributes: true, attributeFilter: ['class'] });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      menu.disconnect();
    };
  }, [armed]);

  // The first moment it is actually on screen counts as shown, and starts the week's rest.
  const nudgeVisible = armed && !away && !sheetOpen;
  useEffect(() => {
    if (!nudgeVisible || seen.current) return;
    seen.current = true;
    restNudge();
    track('nudge_shown', { page: window.location.pathname });
  }, [nudgeVisible]);

  const takeNudge = () => {
    setNudge(null);
    // A group tour's price depends on the date, and the page lists them: go there.
    const dates = nudge?.group ? document.getElementById('dates') : null;
    if (dates) {
      track('nudge_click', { page: window.location.pathname, to: 'dates' });
      const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      // Land on the first date that can be tapped, mid screen, clear of the header.
      // Of the plan on screen: the other plans' dates are in the page but hidden,
      // and a hidden chip can be neither scrolled to nor focused.
      const first = Array.from(dates.querySelectorAll<HTMLElement>('a.fd-date')).find((a) => a.getClientRects().length > 0);
      (first ?? dates).scrollIntoView({
        behavior: still ? 'auto' : 'smooth',
        block: first ? 'center' : 'start',
      });
      first?.focus({ preventScroll: true });
      return;
    }
    open(pagePreset(), 'nudge');
  };

  const ticket: TourPick = { plan: preset?.plan, date: preset?.date, price: preset?.price, basis: preset?.basis };
  const seat = preset?.kind === 'group' && !!preset.destination;

  return (
    <>
      {quiet ? null : (
        <nav className="cta-bar" aria-label="Contact us">
          <a href={site.phoneLink}>
            <IconPhone size={18} />
            Call
          </a>
          <a className="cta-bar-wa" href={waLink(defaultWaMessage)} target="_blank" rel="noopener noreferrer">
            <IconWhatsApp size={18} />
            WhatsApp
          </a>
          <button type="button" className="cta-bar-main" onClick={() => open(pagePreset(), 'bar')}>
            <IconPlane size={16} color="currentColor" />
            {group ? 'Book My Seat' : 'Get Price'}
          </button>
        </nav>
      )}

      {nudge !== null && !quiet ? (
        <aside
          ref={nudgeRef}
          className={`nudge${nudgeVisible ? '' : ' is-away'}`}
          aria-label={nudge.group ? 'Check seats' : 'Ask for a price'}
        >
          <button type="button" className="nudge-go" onClick={takeNudge}>
            <span className="nudge-text">
              <span className="nudge-long">{nudge.text}</span>
              <span className="nudge-short">{nudge.short}</span>
            </span>
            <span className="nudge-cta">
              {nudge.go}
              <IconChevron />
            </span>
          </button>
          <button type="button" className="nudge-x" onClick={() => setNudge(null)} aria-label="Close">
            <span aria-hidden="true">&times;</span>
          </button>
        </aside>
      ) : null}

      <dialog
        ref={dialogRef}
        className="sheet"
        aria-labelledby="sheet-title"
        onClick={(e) => e.target === e.currentTarget && close()}
        onClose={() => setSheetOpen(false)}
      >
        <div className="sheet-card">
          <button type="button" className="sheet-x" onClick={close} aria-label="Close">
            <span aria-hidden="true">&times;</span>
          </button>
          <TicketLine className="ticket-line sheet-ticket" pick={ticket} />
          <h2 id="sheet-title">
            {seat
              ? `Hold my seat on ${preset?.destination}`
              : preset?.destination
                ? `Get the price for ${preset.destination}`
                : 'Get a price for your trip'}
          </h2>
          {/* The short form asks where to go only when the page has not said. */}
          <p className="sheet-lead">
            {preset?.destination ? 'Three' : 'Four'} details. A real person from our Kolhapur office replies on WhatsApp
            within 24 hours.
          </p>
          {preset ? <EnquiryForm key={opened} source="plan-my-trip" compact preset={preset} /> : null}
        </div>
      </dialog>
    </>
  );
}
