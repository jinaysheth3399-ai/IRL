import type { Metadata } from 'next';
import Link from 'next/link';
import { PlanTripButton, SectionHead, IconCheck } from '@/components/ui';
import { GroupTourCard } from '@/components/fd';
import { fdAsOf, fdBasis, groupTours, groupToursByRegion, type FdTour } from '@/lib/fixed-departures';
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

export const metadata: Metadata = {
  title: 'Group Tours with Fixed Dates from Mumbai',
  description:
    'Fixed departure group tours booked from Kolhapur: Thailand, Japan and more. Flights from Mumbai, hotels and sightseeing set. Pick a date and we hold your seats.',
};

const promises = [
  'The date is fixed. So is the flight.',
  'One price per person covers what the page lists.',
  'The group size is written on every trip, so you know who you travel with.',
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

export default function GroupToursPage() {
  const regions = groupToursByRegion();
  const anyPrice = groupTours.some((t) => t.fromPrice != null);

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
            Pick a date and we hold your seats, with the flights, hotels and sightseeing already arranged.
          </p>
          {regions.length > 1 ? (
            <nav className="fd-jump" aria-label="Jump to a region">
              {regions.map((r) => (
                <a key={r.key} className="tag" href={`#${r.key}`}>
                  {r.label} <span className="fd-jump-n">{r.tours.length}</span>
                </a>
              ))}
            </nav>
          ) : null}
        </div>
      </section>

      {regions.map((r) => (
        <section key={r.key} className="section fd-region-sec" id={r.key}>
          <div className="container">
            <h2 className="hand fd-region">{r.label}</h2>
            {r.tours.some((t) => t.fromPrice != null) ? <p className="fd-region-terms">{regionTerms(r.tours)}</p> : null}
            <div className="grid-cards fd-grid">
              {r.tours.map((t) => (
                <GroupTourCard key={t.slug} tour={t} />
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
