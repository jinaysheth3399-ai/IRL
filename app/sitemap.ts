import type { MetadataRoute } from 'next';
import { destinations } from '@/lib/destinations';
import { groupTours, fdBuiltOn } from '@/lib/fixed-departures';
import { fdGuides } from '@/lib/fd-guides';
import { siteUrl } from '@/lib/site';

export const dynamic = 'force-static';

// The last visible change to the home, listing and trip pages: the lapsed
// brochure prices came off them on this date. A real date, so crawlers that
// still hold the old prices know to read the pages again. Move it forward
// whenever those pages change in a way a reader would notice.
const tripPagesChangedOn = '2026-12-05';

// Static export: generated once at build. Priorities follow the funnel: the
// destination pages are where price-intent searches should land, the listing
// pages gather them, and the utility pages trail.
export default function sitemap(): MetadataRoute.Sitemap {
  const page = (path: string, priority: number): MetadataRoute.Sitemap[number] => ({
    url: `${siteUrl}${path}`,
    changeFrequency: 'monthly',
    priority,
  });

  return [
    { ...page('/', 1), lastModified: tripPagesChangedOn },
    { ...page('/india-trips/', 0.9), lastModified: tripPagesChangedOn },
    { ...page('/world-trips/', 0.9), lastModified: tripPagesChangedOn },
    ...destinations.map((d) => ({ ...page(`/trips/${d.slug}/`, 0.8), lastModified: tripPagesChangedOn })),
    // Live group tours only: a draft has no page, so it has no entry.
    ...(groupTours.length ? [page('/group-tours/', 0.9)] : []),
    // Region guides (/group-tours/japan/) and the Kolhapur page are rebuilt from the same sync.
    ...(groupTours.length ? [{ ...page('/group-tours-from-kolhapur/', 0.85), lastModified: fdBuiltOn }] : []),
    ...fdGuides.map((g) => ({ ...page(`/group-tours/${g.key}/`, 0.85), lastModified: fdBuiltOn, changeFrequency: 'weekly' as const })),
    // Their dates and prices really do change with each sync, so they carry
    // the date of the last one. The utility pages below claim no date.
    ...groupTours.map((t) => ({ ...page(`/group-tours/${t.slug}/`, 0.8), lastModified: fdBuiltOn, changeFrequency: 'weekly' as const })),
    page('/plan-my-trip/', 0.7),
    page('/digital-franchise/', 0.7),
    page('/how-it-works/', 0.6),
    page('/why-us/', 0.5),
    page('/reviews/', 0.5),
    page('/about/', 0.5),
    page('/faq/', 0.5),
    page('/contact/', 0.5),
  ];
}
