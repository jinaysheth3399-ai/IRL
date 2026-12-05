'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { site, waLink, defaultWaMessage } from '@/lib/site';
import { IconPhone, IconPlane, IconWhatsApp } from '@/components/ui';
import { EnquiryForm } from '@/components/enquiry-form';
import { rememberAdSource, track } from '@/lib/track';

type Preset = { destination?: string; date?: string; nights?: number };

const NUDGE_KEY = 'irl-nudge-until';
const NUDGE_AFTER_MS = 45000;
const NUDGE_SCROLL = 0.55;
const NUDGE_REST_DAYS = 7;

/** Pages that already are a form, or speak to partners, not travellers. */
const QUIET = ['/plan-my-trip/', '/contact/', '/digital-franchise/'];

/** What the current page is about, read from the marker a trip or tour page leaves. */
function pagePreset(): Preset {
  const el = document.querySelector<HTMLElement>('[data-enquiry-destination]');
  if (!el) return {};
  const nights = Number(el.dataset.enquiryNights);
  return { destination: el.dataset.enquiryDestination, nights: Number.isInteger(nights) && nights > 0 ? nights : undefined };
}

/**
 * Everything that follows a visitor around the site:
 *  - remembers which ad brought them and reports WhatsApp taps and calls;
 *  - the phone action bar (Call, WhatsApp, Get Price), always in reach;
 *  - the price request sheet, which opens over the page instead of sending the
 *    visitor to a separate form page;
 *  - one quiet prompt later in the visit, at most once a week.
 */
export function VisitLayer() {
  const pathname = usePathname();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [preset, setPreset] = useState<Preset | null>(null);
  const [opened, setOpened] = useState(0);
  const [nudge, setNudge] = useState<string | null>(null);
  const quiet = QUIET.includes(pathname);

  const open = useCallback((p: Preset, from: string) => {
    setPreset(p);
    setOpened((n) => n + 1);
    setNudge(null);
    track('price_form_open', { from, destination: p.destination });
    // After the state above has rendered the form for this preset.
    requestAnimationFrame(() => {
      const d = dialogRef.current;
      if (d && !d.open) d.showModal();
    });
  }, []);

  const close = useCallback(() => dialogRef.current?.close(), []);

  useEffect(() => {
    rememberAdSource();
  }, []);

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
        const q = new URLSearchParams(href.slice(href.indexOf('?') + 1));
        const destination = q.get('destination');
        if (!destination) return;
        e.preventDefault();
        const nights = Number(q.get('nights'));
        open({ destination, date: q.get('date') ?? undefined, nights: nights > 0 ? nights : undefined }, 'button');
      }
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [open]);

  // The later prompt. Time on page or depth of scroll, whichever comes first.
  useEffect(() => {
    setNudge(null);
    if (quiet) return;
    try {
      if (Number(localStorage.getItem(NUDGE_KEY) ?? 0) > Date.now()) return;
    } catch {
      return;
    }
    let done = false;
    const show = () => {
      if (done || dialogRef.current?.open) return;
      done = true;
      setNudge(pagePreset().destination ?? '');
      track('nudge_shown', { page: window.location.pathname });
    };
    const timer = window.setTimeout(show, NUDGE_AFTER_MS);
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (max > 600 && window.scrollY / max > NUDGE_SCROLL) show();
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      done = true;
      window.clearTimeout(timer);
      window.removeEventListener('scroll', onScroll);
    };
  }, [pathname, quiet]);

  const restNudge = () => {
    setNudge(null);
    try {
      localStorage.setItem(NUDGE_KEY, String(Date.now() + NUDGE_REST_DAYS * 86400000));
    } catch {
      // Without storage it may show again next visit; that is acceptable.
    }
  };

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
            Get Price
          </button>
        </nav>
      )}

      {nudge !== null && !quiet ? (
        <aside className="nudge" aria-label="Ask for a price">
          <button type="button" className="nudge-x" onClick={restNudge} aria-label="Close">
            <span aria-hidden="true">&times;</span>
          </button>
          <p className="nudge-title">{nudge ? `Want the price for ${nudge}?` : 'Want a price for your trip?'}</p>
          <p className="nudge-text">Leave your number. We send it on WhatsApp within 24 hours.</p>
          <button
            type="button"
            className="btn btn-leaf"
            onClick={() => {
              restNudge();
              open(pagePreset(), 'nudge');
            }}
          >
            Get My Price
          </button>
        </aside>
      ) : null}

      <dialog ref={dialogRef} className="sheet" aria-labelledby="sheet-title" onClick={(e) => e.target === e.currentTarget && close()}>
        <div className="sheet-card">
          <button type="button" className="sheet-x" onClick={close} aria-label="Close">
            <span aria-hidden="true">&times;</span>
          </button>
          <h2 id="sheet-title">{preset?.destination ? `Get the price for ${preset.destination}` : 'Get a price for your trip'}</h2>
          <p className="sheet-lead">Three details. A real person from our Kolhapur office replies on WhatsApp within 24 hours.</p>
          {preset ? <EnquiryForm key={opened} source="plan-my-trip" compact preset={preset} /> : null}
        </div>
      </dialog>
    </>
  );
}
