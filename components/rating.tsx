import { site } from '@/lib/site';

/**
 * The Google rating as a ticket stamp, linking to the reviews themselves.
 * The numbers live in lib/site.ts with the date they were read; update them
 * there when the profile changes. Never shown without the link to the source.
 */
export function RatingStamp({ className = '' }: { className?: string }) {
  const r = site.google.rating;
  return (
    <a className={`rating-stamp ${className}`.trim()} href={site.google.reviews} target="_blank" rel="noopener noreferrer">
      <span className="rating-stars" aria-hidden="true">
        ★★★★★
      </span>
      <span className="rating-num">{r.value}</span>
      <span className="rating-meta">
        on Google, {r.count} reviews
      </span>
    </a>
  );
}
