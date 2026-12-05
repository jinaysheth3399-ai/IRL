import type { Metadata } from 'next';
import Link from 'next/link';
import { TripCard, PlanTripButton, PhotoCreditLine } from '@/components/ui';
import { worldTrips } from '@/lib/destinations';
import { fare, PRICES_VALID_UNTIL_LABEL } from '@/lib/price';
import { pageOpenGraph } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'International Tour Packages from Kolhapur',
  description:
    'Dubai, Bali, Thailand, Vietnam and more. Eight trips across the world, with full visa and flight help from our Kolhapur office. Get your exact price on WhatsApp.',
  // Title and description fill in from the two above.
  openGraph: pageOpenGraph('/world-trips/'),
};

/** The first sentence of a best-time note, without its full stop: "October to March". */
function shortSeason(bestTime: string): string {
  return bestTime.split('. ')[0].replace(/\.$/, '');
}

export default function WorldTripsPage() {
  return (
    <>
      <section className="section" style={{ paddingTop: 'clamp(2.5rem, 6vw, 4.5rem)' }}>
        <div className="container">
          <h1>
            World Trips <span className="h1-sub">International tour packages from Kolhapur</span>
          </h1>
          <p style={{ marginTop: '1rem', color: 'var(--cream-soft)', fontSize: '1.15rem' }}>
            Eight trips across the world, with full visa and flight help from our Kolhapur office. Every plan is a standard itinerary that we customize: days, hotels, route and food, built around your group.
          </p>
        </div>
      </section>

      <section className="section" style={{ paddingTop: '2.5rem' }}>
        <div className="container">
          {/* Unlike the home grid, each pass here says when to go and who it suits,
              so the list helps a visitor choose. The price action sits under the
              pass, not inside it: one link cannot hold another. */}
          <div className="grid-cards trip-list">
            {worldTrips.map((d) => (
              <div key={d.slug} className="trip-item">
                <TripCard
                  slug={d.slug}
                  name={d.name}
                  durationShort={d.durationShort}
                  photo={d.photo}
                  code={d.code}
                  fare={fare(d.priceFrom)}
                  season={shortSeason(d.bestTime)}
                  suits={d.goodFor.slice(0, 3)}
                />
                <PlanTripButton destination={d.name} className="trip-ask">
                  Request Pricing<span className="sr-only"> for {d.name}</span>
                </PlanTripButton>
              </div>
            ))}
          </div>
          {worldTrips.some((d) => d.priceFrom) ? (
            <p className="fare-footnote">From prices are group rates, valid till {PRICES_VALID_UNTIL_LABEL}.</p>
          ) : null}
          <PhotoCreditLine />
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="note" style={{ maxWidth: '44rem', marginInline: 'auto', textAlign: 'center', padding: '2.5rem 2rem' }}>
            <i className="tape" aria-hidden="true" />
            <h2>Not sure which trip fits?</h2>
            <p style={{ margin: '0.75rem auto 1.5rem' }}>Message us. We suggest the right trip for your group.</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.9rem', justifyContent: 'center' }}>
              <PlanTripButton />
              <Link className="btn btn-ghost" href="/india-trips/">
                See India Trips
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
