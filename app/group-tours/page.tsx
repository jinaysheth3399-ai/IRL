import type { Metadata } from 'next';
import Link from 'next/link';
import { PlanTripButton, SectionHead, IconCheck } from '@/components/ui';
import { GroupTourCard } from '@/components/fd';
import { FdFilters } from '@/components/fd-filters';
import { fdAsOf, fdBasis, groupTours, groupToursByRegion, monthName, type FdTour } from '@/lib/fixed-departures';
import { pageOpenGraph } from '@/lib/seo';
import { siteUrl } from '@/lib/site';

const listJsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'ItemList',
      name: 'Group tours with fixed dates',
      itemListElement: groupTours.map((t, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: t.title,
        url: `${siteUrl}/group-tours/${t.slug}/`,
      })),
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${siteUrl}/` },
        { '@type': 'ListItem', position: 2, name: 'Group Tours', item: `${siteUrl}/group-tours/` },
      ],
    },
  ],
};

const title = 'Group Tours with Fixed Dates from Mumbai';
// Not every plan includes sightseeing (the Phuket Combo plan is flights and
// hotels only), so the summary promises only what every tour has.
const description =
  'Group tours with fixed dates, booked from Kolhapur: Thailand, Japan, Europe and more. Hotels set, most with flights from Mumbai. Pick a date, we hold your seats.';

export const metadata: Metadata = {
  title,
  description,
  openGraph: pageOpenGraph('/group-tours/', { title: `${title} | IRL`, description }),
};

// Most tours, not all: the Egypt tours are land only, and their group size is
// left off until the supplier says whether the touring is private (17 Dec 2026).
const promises = [
  'The date is fixed, and on most tours so is the flight.',
  'One price per person covers what the page lists.',
  groupTours.every((t) => t.group)
    ? 'The group size is written on every trip, so you know who you travel with.'
    : 'Most trips state their group size, so you know who you travel with.',
  'Flights are from Mumbai unless the trip says otherwise. We can arrange your travel from Kolhapur to the airport.',
  'Booked through our Kolhapur office, with one person to call.',
];

/**
 * The full price basis, said once per region so the cards can carry the short
 * form. When a region mixes tours with and without flights, the cards say
 * which is which.
 */
function regionTerms(tours: FdTour[]): string {
  const bases = [...new Set(tours.map((t) => fdBasis(t)))];
  return bases.length === 1
    ? `Prices are per person on ${bases[0]}, as on ${fdAsOf}.`
    : `Prices are per person on twin sharing, as on ${fdAsOf}. Each tour says which flights are included and where they leave from.`;
}

/** Length and budget bands, shown only when at least one tour falls in them. */
const NIGHT_BANDS = [
  { key: '1-5', label: 'Up to 5 nights', min: 1, max: 5 },
  { key: '6-8', label: '6 to 8 nights', min: 6, max: 8 },
  { key: '9-11', label: '9 to 11 nights', min: 9, max: 11 },
  { key: '12-99', label: '12 nights or more', min: 12, max: 99 },
];
const BUDGET_BANDS = [
  { key: '0-1', label: 'Under Rs 1 lakh', min: 0, max: 100000 },
  { key: '1-2.5', label: 'Rs 1 to 2.5 lakh', min: 100000, max: 250000 },
  { key: '2.5-3.5', label: 'Rs 2.5 to 3.5 lakh', min: 250000, max: 350000 },
  { key: '3.5-99', label: 'Over Rs 3.5 lakh', min: 350000, max: 99000000 },
];

export default function GroupToursPage() {
  const regions = groupToursByRegion();
  const anyPrice = groupTours.some((t) => t.fromPrice != null);
  const months = [...new Set(groupTours.flatMap((t) => t.months))].sort().map((m) => ({ key: m, label: monthName(m) }));
  const nightBands = NIGHT_BANDS.filter((b) => groupTours.some((t) => t.nights >= b.min && t.nights <= b.max));
  const budgetBands = BUDGET_BANDS.filter((b) =>
    groupTours.some((t) => t.fromPrice != null && t.fromPrice >= b.min && t.fromPrice < b.max),
  );

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(listJsonLd).replace(/</g, String.fromCharCode(92) + 'u003c') }}
      />
      <section className="section fd-list-top">
        <div className="container">
          <h1 className="fd-list-h1">Group tours with fixed dates</h1>
          <p className="fd-list-lead">
            Pick a date and we hold your seats. The hotels are already arranged, the flights too on most tours, and
            each tour lists what else is in.
          </p>
          <FdFilters
            regions={regions.map((r) => ({ key: r.key, label: r.label, count: r.tours.length }))}
            months={months}
            nights={nightBands}
            budgets={budgetBands}
            total={groupTours.length}
          />
        </div>
      </section>

      {regions.map((r) => (
        <section key={r.key} className="section fd-region-sec" id={r.key} data-fd-section="">
          <div className="container">
            <h2 className="hand fd-region">{r.label}</h2>
            {r.tours.some((t) => t.fromPrice != null) ? <p className="fd-region-terms">{regionTerms(r.tours)}</p> : null}
            <p className="fd-region-guide">
              <Link href={`/group-tours/${r.key}/`}>
                {r.tours.length > 1 ? `Compare the ${r.tours.length} ${r.label} tours` : `More about the ${r.label} tour`}: dates, meals and
                prices
              </Link>
            </p>
            <div className="grid-cards fd-grid">
              {r.tours.map((t) => (
                <GroupTourCard key={t.slug} tour={t} filterable />
              ))}
            </div>
          </div>
        </section>
      ))}

      <section className="section" style={{ paddingTop: '1.5rem' }}>
        <div className="container">
          {anyPrice ? (
            <p className="fare-footnote">
              Prices and seats are as on {fdAsOf}. Both change often, so we confirm them on WhatsApp before you pay.
              Prices are per person on twin sharing. GST and TCS are extra as applicable.
            </p>
          ) : null}
        </div>
      </section>

      <section className="section">
        <div className="container grid-2" style={{ alignItems: 'center' }}>
          <div>
            <SectionHead title="How a fixed date trip is different" />
            <ul className="list-plain" style={{ maxWidth: '46rem' }}>
              {promises.map((line) => (
                <li key={line} style={{ paddingBlock: '0.45rem' }}>
                  <IconCheck color="var(--marigold)" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
            <p className="fd-region-guide" style={{ marginTop: '1rem' }}>
              <Link href="/group-tours-from-kolhapur/">Booking from Kolhapur? See how joining works</Link>
            </p>
          </div>
          <div className="note" style={{ textAlign: 'center', padding: '2.25rem 1.75rem' }}>
            <i className="tape" aria-hidden="true" />
            <h2>Want your own dates?</h2>
            <p style={{ margin: '0.75rem auto 1.5rem' }}>
              Every trip can also be built just for your family, on the dates you choose.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.9rem', justifyContent: 'center' }}>
              <PlanTripButton />
              <Link className="btn btn-ghost" href="/world-trips/" style={{ color: 'var(--ink)' }}>
                See World Trips
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
