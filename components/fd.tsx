import Link from 'next/link';
import { IconPlane, photoSrcSet } from '@/components/ui';
import { fdBasis, fdBasisShort, rupees, seasonLabel, type FdTour } from '@/lib/fixed-departures';

/**
 * Boarding pass for a group tour. Same pass as TripCard, with two differences
 * that are the whole point of a fixed departure: it leaves from Mumbai (BOM,
 * flights included), and it has dates. A land-only tour (the Egypt ones) has
 * no flight to draw, so its pass reads "Cairo · Land only" instead.
 *
 * The fare sits in a foot pinned to the bottom of the pass, so a row of passes
 * lines up price to price whatever the length of the names above. On phones
 * (and always when `compact`) the pass turns sideways: photo on the left,
 * details on the right, one per row. The full basis is said once per region on
 * /group-tours/ and on the tour page; the card carries the one-line form.
 */
export function GroupTourCard({
  tour,
  compact = false,
  filterable = false,
}: {
  tour: FdTour;
  compact?: boolean;
  /** On /group-tours/ the cards carry what FdFilters filters on. */
  filterable?: boolean;
}) {
  const priced = tour.fromPrice != null;
  const season = seasonLabel(tour);
  // Airport codes, like the trip cards' "KLH ✈ SXR": "Ho Chi Minh City" cut to
  // "HO CHI MINH CI…" on a narrow pass. A city without a known code shows its name.
  const city = tour.toCode ?? tour.route[0]?.city ?? tour.regionLabel;
  const spoken = priced ? `From Rs ${rupees(tour.fromPrice!)} per person, ${fdBasis(tour)}` : 'Price on request';
  return (
    <Link
      className={compact ? 'print-link fd-card is-compact' : 'print-link fd-card'}
      href={`/group-tours/${tour.slug}/`}
      {...(filterable
        ? {
            'data-fd-card': '',
            'data-fd-region': tour.region,
            'data-fd-nights': String(tour.nights),
            'data-fd-months': tour.months.join(' '),
            'data-fd-price': tour.fromPrice != null ? String(tour.fromPrice) : '',
          }
        : {})}
    >
      <span className="sr-only">
        {tour.title} group tour, {tour.nights} nights, departures {season}. {spoken}.
      </span>
      <span className="print pass fd-pass" aria-hidden="true">
        <i className="corner tl" />
        <i className="corner tr" />
        <span className="frame fd-pass-photo">
          {tour.photo ? (
            <img
              src={tour.photo}
              srcSet={photoSrcSet(tour.photo)}
              alt=""
              loading="lazy"
              sizes={compact ? '8rem' : '(max-width: 640px) 8rem, (max-width: 980px) 50vw, 25vw'}
            />
          ) : null}
        </span>
        <span className="pass-meta fd-pass-meta">
          <span className="pass-route hand fd-pass-route">
            {tour.flightsIncluded ? (
              <>
                <span>{tour.fromCode ?? 'BOM'}</span>
                <IconPlane size={13} color="var(--leaf)" />
                <span className="fd-pass-city">{city}</span>
              </>
            ) : (
              <>
                <span className="fd-pass-city">{tour.route[0]?.city ?? city}</span>
                <span>·</span>
                <span>Land only</span>
              </>
            )}
          </span>
          <span className="pass-duration hand">
            {tour.nights}N {tour.days}D
          </span>
          <span className="pass-name">{tour.title}</span>
          <span className="fd-pass-season hand">Departs {season}</span>
        </span>
        <span className="fd-pass-foot">
          <span className="fd-pass-fare">
            {priced ? (
              <>
                <span className="fd-pass-cur hand">From Rs</span>
                <span className="fd-pass-num">{rupees(tour.fromPrice!)}</span>
              </>
            ) : (
              <span className="fd-pass-num is-ask">Price on request</span>
            )}
          </span>
          <span className="fd-pass-basis">{fdBasisShort(tour)}</span>
        </span>
      </span>
    </Link>
  );
}
