import Link from 'next/link';
import { IconPlane } from '@/components/ui';
import { fdBasis, rupees, seasonLabel, type FdTour } from '@/lib/fixed-departures';

/**
 * Boarding pass for a group tour. Same pass as TripCard, with two differences
 * that are the whole point of a fixed departure: it leaves from Mumbai (BOM,
 * flights included), and it has dates.
 */
export function GroupTourCard({ tour }: { tour: FdTour }) {
  const price = tour.fromPrice != null ? `From Rs ${rupees(tour.fromPrice)} per person` : 'Price on request';
  const season = seasonLabel(tour);
  return (
    <Link className="print-link" href={`/group-tours/${tour.slug}/`}>
      <span className="sr-only">
        {tour.title} group tour, {tour.nights} nights, departures {season}. {price}, {fdBasis(tour)}.
      </span>
      <span aria-hidden="true">
        <span className="print pass" style={{ display: 'block' }}>
          <i className="corner tl" />
          <i className="corner tr" />
          <span className="frame" style={{ display: 'block', aspectRatio: '4 / 3' }}>
            {tour.photo ? (
              <img
                src={tour.photo}
                srcSet={`${tour.photo.replace('.jpg', '-640.jpg')} 640w, ${tour.photo} 1600w`}
                alt=""
                loading="lazy"
                sizes="(max-width: 980px) 50vw, 25vw"
              />
            ) : null}
          </span>
          <span className="pass-meta">
            <span className="pass-route hand">
              BOM <IconPlane size={13} color="var(--leaf)" /> {tour.route[0]?.city ?? tour.regionLabel}
            </span>
            <span className="pass-duration hand">
              {tour.nights}N {tour.days}D
            </span>
            <span className="pass-name">{tour.title}</span>
            <span className="pass-fare hand">
              <span className="pass-fare-amt">{price}</span>
              <span className="pass-fare-basis">{fdBasis(tour)}</span>
              <span className="pass-fare-basis">Departs {season}</span>
            </span>
          </span>
        </span>
      </span>
    </Link>
  );
}
