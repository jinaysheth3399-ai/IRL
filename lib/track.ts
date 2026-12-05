// Visitor-side tracking helpers. Browser only.
//
// Two jobs:
//  1. Remember where a visit came from (the ad tags on the landing address),
//     so the lead that reaches the CRM still says which ad produced it even
//     when the visitor has clicked through three pages first.
//  2. Report the actions that matter (WhatsApp taps, calls, enquiries) to
//     whichever analytics tags are installed. With none installed this is a
//     no-op, so the hooks can ship before the IDs exist.

const SOURCE_KEY = 'irl-ad-source';
const AD_PARAMS = /^(utm_[a-z]+|gclid|gbraid|wbraid|gad_source|fbclid|msclkid)$/;

type Win = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  fbq?: (...args: unknown[]) => void;
};

/** Call once per page load. Keeps the first ad tags of the session; later pages never overwrite them. */
export function rememberAdSource(): void {
  try {
    if (sessionStorage.getItem(SOURCE_KEY)) return;
    const found = new URLSearchParams();
    new URLSearchParams(window.location.search).forEach((value, key) => {
      if (AD_PARAMS.test(key) && value) found.set(key, value.slice(0, 120));
    });
    const ref = document.referrer && !document.referrer.includes(window.location.host) ? new URL(document.referrer).host : '';
    if (ref && !found.has('utm_source')) found.set('ref', ref);
    found.set('landing', window.location.pathname);
    sessionStorage.setItem(SOURCE_KEY, found.toString());
  } catch {
    // Private mode or blocked storage: the lead simply arrives without a source.
  }
}

/**
 * The address a lead is filed under: the page the form was sent from, with the
 * visit's ad tags put back on. The CRM stores this line as "Page:", so the ad
 * source reaches it without the CRM needing a new field.
 */
export function pageUrlWithSource(): string {
  const url = new URL(window.location.href);
  try {
    const kept = new URLSearchParams(sessionStorage.getItem(SOURCE_KEY) ?? '');
    kept.forEach((value, key) => {
      if (!url.searchParams.has(key)) url.searchParams.set(key, value);
    });
  } catch {
    // No stored source.
  }
  // The CRM rejects a pageUrl over 500 characters with a 400, which would
  // stall the form, so a long ad tag is cut short rather than sent whole.
  return url.toString().slice(0, 500);
}

/** Report an action. Names are GA4-style; the Meta Pixel gets its standard events where one fits. */
export function track(event: string, params: Record<string, string | number | undefined> = {}): void {
  const w = window as Win;
  try {
    (w.dataLayer = w.dataLayer ?? []).push({ event, ...params });
    w.gtag?.('event', event, params);
    if (w.fbq) {
      if (event === 'enquiry_submit' || event === 'franchise_submit') w.fbq('track', 'Lead', params);
      else if (event === 'whatsapp_click' || event === 'phone_click') w.fbq('track', 'Contact', params);
      else w.fbq('trackCustom', event, params);
    }
  } catch {
    // Analytics must never break the page.
  }
}
