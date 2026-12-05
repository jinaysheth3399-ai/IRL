import type { Metadata } from 'next';
import Link from 'next/link';
import { TripCard, PlanTripButton } from '@/components/ui';
import { worldTrips } from '@/lib/destinations';
import { fare, PRICES_VALID_UNTIL_LABEL } from '@/lib/price';

export const metadata: Metadata = {
  title: 'International Tour Packages from Kolhapur',
  description:
    'Dubai, Bali, Thailand, Vietnam and more. Eight trips across the world, with full visa and flight help from our Kolhapur office. Get your exact price on WhatsApp.',
};

const rotations = [-2, 1.5, -1, 2, -1.5, 1, -2.5, 1.8];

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
          <div className="grid-cards">
            {worldTrips.map((d, i) => (
              <TripCard
                key={d.slug}
                slug={d.slug}
                name={d.name}
                durationShort={d.durationShort}
                photo={d.photo}
                rotate={rotations[(i + 3) % rotations.length]}
                code={d.code}
                fare={fare(d.priceFrom)}
              />
            ))}
          </div>
          {worldTrips.some((d) => d.priceFrom) ? (
            <p className="fare-footnote">From prices are group rates, valid till {PRICES_VALID_UNTIL_LABEL}.</p>
          ) : null}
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
              <Link className="btn btn-ghost" href="/india-trips/" style={{ color: 'var(--ink)' }}>
                See India Trips
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
