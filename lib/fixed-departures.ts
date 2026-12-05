// Group tours with fixed dates ("fixed departures"), sourced from the IRL ERP.
//
// data/fixed-departures.json is written by scripts/sync-fixed-departures.mjs
// and by nothing else. Do not edit it by hand: the script is the only place
// that turns the ERP's net prices into selling prices, and the only place that
// strips supplier names and links.
//
// Server components only. The file is large (every draft itinerary is in it),
// so no 'use client' module may import this one. The enquiry form reads the
// small data/fixed-departure-names.json instead.

import raw from '@/data/fixed-departures.json';

export type FdDeparture = { date: string; price?: number; soldOut?: boolean };
export type FdHotel = { city: string; nights: number; hotel: string; room: string | null; meals: string[] };
export type FdDay = { day: string; title: string; paragraphs: string[]; meals: string | null };
export type FdGroup = { title: string | null; items: string[] };
export type FdFlightLeg = {
  label: string;
  segments: { route: string; flightNo: string | null; times: string | null }[];
  layovers: string[];
};

export type FdPlan = {
  /** "Saver", "Popular"... or "" when the tour has a single plan. */
  name: string;
  fromPrice: number | null;
  hotels: FdHotel[];
  sights: { name: string; included: boolean }[];
  itinerary: FdDay[];
  included: string[];
  includedGroups: FdGroup[];
  excluded: string[];
  policy: FdGroup[];
  flights: FdFlightLeg[];
  flightNote: string[];
  features: string[];
  departures: FdDeparture[];
};

export type FdTour = {
  slug: string;
  /** Stable key from the supplier's own title; photos live under it. */
  key: string;
  /** The name shown everywhere, owner's pattern "Place: theme" (no nights in it). */
  title: string;
  /** "Japan" from "Japan: Cherry Blossom Getaway". */
  place: string;
  /** "Cherry Blossom Getaway". */
  theme: string;
  /** Unique name with the nights, for enquiries and the CRM: "Japan: Cherry Blossom Getaway (7 nights)". */
  label: string;
  supplierTitle?: string;
  region: string;
  regionLabel: string;
  /** Drafts are in the data but are never built, listed or linked. */
  status: 'live' | 'draft';
  draftReason: string | null;
  nights: number;
  days: number;
  route: { city: string; nights: number }[];
  from: string;
  /** Airport code of the departure city, e.g. 'BOM'. */
  fromCode?: string;
  /** Airport (or city) code the group lands at, e.g. 'SGN', 'TYO'. Null when unknown: the card shows the city. */
  toCode?: string | null;
  airline: string | null;
  flightsIncluded: boolean;
  features: string[];
  group: string | null;
  tourManager: boolean;
  hotelsLine: string | null;
  description: string;
  highlights: string[];
  /** Selling price per person. Null means "price on request". */
  fromPrice: number | null;
  firstDate: string;
  lastDate: string;
  months: string[];
  photo: string | null;
  gallery: string[];
  plans: FdPlan[];
};

// Declared before anything that formats a date at module load.
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const data = raw as unknown as { syncedAt: string; builtOn: string; tours: FdTour[] };

/** The same day as a plain date, for the sitemap. */
export const fdBuiltOn = data.builtOn;

/** The day the prices and seats were read from the ERP, e.g. "5 December 2026". */
export const fdAsOf = longDate(data.builtOn);

/**
 * Local preview only: `FD_PREVIEW_DRAFTS=1 npx next build` builds the draft
 * pages too, so they can be checked before they are priced. Never set this on
 * the host: drafts have no price and are not meant to be public yet.
 */
const PREVIEW_DRAFTS = process.env.FD_PREVIEW_DRAFTS === '1';

/**
 * Cheapest plan first, so the first plan a visitor sees carries the tour's own
 * "from" price. The ERP lists plans in supplier order (a Combo before the
 * cheaper Saver). Unpriced plans go last; ties keep the supplier order.
 */
function cheapestFirst(plans: FdPlan[]): FdPlan[] {
  return plans
    .map((p, i) => ({ p, i }))
    .sort((a, b) => (a.p.fromPrice ?? Infinity) - (b.p.fromPrice ?? Infinity) || a.i - b.i)
    .map((x) => x.p);
}

/** Every tour a visitor may see. Drafts never leave this file. */
export const groupTours: FdTour[] = data.tours
  .filter((t) => t.status === 'live' || PREVIEW_DRAFTS)
  .map((t) => ({ ...t, plans: cheapestFirst(t.plans) }));

/** Drafts, for the build log only. */
export const draftGroupTours: FdTour[] = data.tours.filter((t) => t.status !== 'live');

export function getGroupTour(slug: string): FdTour | undefined {
  return groupTours.find((t) => t.slug === slug);
}

/** Live tours by region, in the order regions first appear, soonest departure first within each. */
export function groupToursByRegion(): { key: string; label: string; tours: FdTour[] }[] {
  const out: { key: string; label: string; tours: FdTour[] }[] = [];
  for (const t of groupTours) {
    let g = out.find((x) => x.key === t.region);
    if (!g) out.push((g = { key: t.region, label: t.regionLabel, tours: [] }));
    g.tours.push(t);
  }
  for (const g of out) g.tours.sort((a, b) => a.firstDate.localeCompare(b.firstDate));
  return out;
}

/** "2026-12-16" becomes "16 December 2026". No locale data, so build and browser agree. */
export function longDate(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** "2026-12-16" becomes "16 Dec". */
export function shortDate(ymd: string): string {
  const [, m, d] = ymd.split('-').map(Number);
  return `${d} ${MONTHS[m - 1].slice(0, 3)}`;
}

/** "2026-12-16" becomes "Wed". Computed in UTC, so build and browser agree. */
export function weekday(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number);
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

/** "2026-12" becomes "December 2026". */
export function monthName(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

/** "Dec 2026 to Feb 2027", or one month when the tour runs in only one. */
export function seasonLabel(t: Pick<FdTour, 'months'>): string {
  const short = (ym: string) => {
    const [y, m] = ym.split('-').map(Number);
    return `${MONTHS[m - 1].slice(0, 3)} ${y}`;
  };
  const first = t.months[0];
  const last = t.months[t.months.length - 1];
  return first === last ? short(first) : `${short(first)} to ${short(last)}`;
}

/** 264999 becomes "2,64,999": the Indian grouping, written out so it never depends on the build machine. */
export function rupees(n: number): string {
  const s = String(Math.round(n));
  if (s.length <= 3) return s;
  const head = s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${head},${s.slice(-3)}`;
}

/** "2N Phuket, 2N Krabi" */
export function routeLine(t: Pick<FdTour, 'route'>): string {
  return t.route.map((r) => (r.nights ? `${r.nights}N ${r.city}` : r.city)).join(', ');
}

/** The basis that keeps a group-tour price honest, said the same way everywhere. */
export function fdBasis(t: Pick<FdTour, 'flightsIncluded' | 'from'>): string {
  return t.flightsIncluded ? `twin sharing, flights from ${t.from} included` : 'twin sharing, flights not included';
}

/**
 * The same basis cut to one line for a tour card. Never dropped: the full
 * fdBasis sits once under each region on /group-tours/ and on the tour page.
 */
export function fdBasisShort(t: Pick<FdTour, 'flightsIncluded'>): string {
  return t.flightsIncluded ? 'Per person, twin sharing, flights incl.' : 'Per person, twin sharing, no flights';
}

/** Departures of a plan bucketed by month, in order. */
export function byMonth(deps: FdDeparture[]): { month: string; deps: FdDeparture[] }[] {
  const out: { month: string; deps: FdDeparture[] }[] = [];
  for (const d of deps) {
    const key = d.date.slice(0, 7);
    let g = out.find((x) => x.month === key);
    if (!g) out.push((g = { month: key, deps: [] }));
    g.deps.push(d);
  }
  return out;
}

/** Existing destination pages that have a group tour to point at. */
export const REGION_FOR_DESTINATION: Record<string, string> = {
  thailand: 'thailand',
  vietnam: 'vietnam',
};
