import type { Metadata } from 'next';
import Link from 'next/link';
import { SectionHead, WaButton, PlanTripButton } from '@/components/ui';
import { RatingStamp } from '@/components/rating';
import { guestReviews } from '@/lib/content';
import { defaultWaMessage, site } from '@/lib/site';
import { pageOpenGraph } from '@/lib/seo';

const rating = site.google.rating;

export const metadata: Metadata = {
  title: { absolute: 'IRL Traveller Reviews | Holidays from Kolhapur' },
  // The rating comes from lib/site.ts, so it can never drift from the stamp.
  description: `Reviews of In Real Life (IRL), the travel agency in Kolhapur, from guests who book their holidays with our team. Rated ${rating.value} on Google from ${rating.count} reviews.`,
  openGraph: pageOpenGraph('/reviews/'),
};

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
/** '2026-12-05' to '5 December 2026'. */
function longDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/**
 * Ways to check IRL before paying. Every line repeats something the site
 * already promises (lib/site.ts, lib/content.ts); nothing new is claimed here.
 * No reward is ever tied to a review: Google removes reviews bought with
 * discounts, and seo/content-guidelines.md rules it out.
 */
const checks = [
  {
    title: 'Read our Google reviews.',
    text: 'Every review travellers have posted is on our Google profile, not only the three on this page.',
  },
  {
    title: 'Talk to a past traveller.',
    text: 'Ask us on WhatsApp and we will connect you with guests who have taken the trip you are planning.',
  },
  {
    title: 'Visit our office.',
    text: `Trade Center, Station Road, Kolhapur, 2nd floor. Open ${site.timings}. No appointment needed.`,
  },
  {
    title: 'Get it all in writing.',
    text: 'Before you pay, you get a day-wise plan with the exact price and every inclusion and exclusion. Every payment gets a written confirmation and receipt.',
  },
];

// Each answer is drawn from the reviews themselves, the founder's record on
// /about/, or copy the site already carries. Plain text, so the markup and the
// page say the same thing.
const reviewFaqs = [
  {
    q: 'Are the reviews on this page real?',
    a: 'Yes. Each one was sent to us by the guest, with their name and photo, and edited only for clarity. The words and every claim are theirs. For more, read our Google profile, where travellers post directly.',
  },
  {
    q: 'IRL is a new name. Is the team new?',
    a: 'No. The IRL name and the Kolhapur office are new, but the team is not. All three guests above book their holidays with this same team, and one says that for their family and friends the service is at least 15 years old. Our founder, Koustubh Rajepandhare, has managed destination operations in Thailand, Bali, Vietnam and Dubai.',
  },
  {
    q: 'Can I speak to someone who has travelled with IRL?',
    a: 'Yes. Ask us on WhatsApp for traveller references. We will connect you with guests who have taken the trip you are planning.',
  },
  {
    q: 'How do I leave a review?',
    a: 'Use the Leave a review on Google link on this page. It opens the review box on our Google profile. Write honestly about how your trip went, good or bad.',
  },
];

// FAQPage only. No Review or AggregateRating markup: Google treats a business
// marking up its own reviews as self-serving, and seo/content-guidelines.md
// rules it out.
const faqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: reviewFaqs.map((f) => ({
    '@type': 'Question',
    name: f.q,
    acceptedAnswer: { '@type': 'Answer', text: f.a },
  })),
};

export default function ReviewsPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd).replace(/</g, String.fromCharCode(92) + 'u003c') }}
      />
      <section className="section" style={{ paddingTop: 'clamp(2.5rem, 6vw, 4.5rem)' }}>
        <div className="container">
          <h1 style={{ marginBottom: '1rem' }}>Real trips. Real people. Real reviews.</h1>
          <p className="page-lead">
            What travellers say about In Real Life (IRL), the travel agency in Kolhapur. The three reviews below were
            sent to us by the guests, with their names and photos. Our Google profile has every review travellers have
            posted there.
          </p>
          <RatingStamp />
          <div className="grid-3 reviews-grid">
            {guestReviews.map((r, i) => (
              <figure key={r.name} className="note" style={{ transform: `rotate(${[-0.6, 0.7, -0.4][i % 3]}deg)` }}>
                <i className="tape" aria-hidden="true" />
                {r.photo ? <img className="review-photo" src={r.photo} alt={r.name} loading="lazy" /> : null}
                <blockquote>
                  <p>&ldquo;{r.text}&rdquo;</p>
                </blockquote>
                <figcaption className="review-byline hand">
                  <span>
                    {r.name}
                    {r.tag ? (
                      <>
                        <br />
                        <span style={{ fontWeight: 400 }}>{r.tag}</span>
                      </>
                    ) : null}
                  </span>
                </figcaption>
              </figure>
            ))}
          </div>
          {/* Links rather than a widget: a reviews widget needs a third-party
              script or a paid API, and this site is static. The Google listing
              holds every review, not only the three we chose to show. */}
          <div
            style={{
              marginTop: '2.5rem',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: '1rem 1.75rem',
            }}
          >
            <a className="btn btn-ghost" href={site.google.reviews} target="_blank" rel="noopener noreferrer">
              Read all our reviews on Google
            </a>
            <p style={{ color: 'var(--cream-soft)' }}>
              Travelled with us?{' '}
              <a href={site.google.writeReview} target="_blank" rel="noopener noreferrer">
                Leave a review on Google
              </a>
            </p>
          </div>
        </div>
      </section>

      {/* Where the reviews come from, said plainly */}
      <section className="section">
        <div className="container">
          <SectionHead title="Where these reviews come from" />
          <div className="grid-2">
            <div className="note" style={{ transform: 'rotate(-0.5deg)' }}>
              <i className="tape" aria-hidden="true" />
              <h3>Sent to us by our guests</h3>
              <p style={{ marginTop: '0.5rem' }}>
                The three reviews on this page came to us directly from the guests, with their names and photos. We
                edited them only for clarity. The words and every claim are theirs.
              </p>
            </div>
            <div className="note" style={{ transform: 'rotate(0.6deg)' }}>
              <i className="tape" aria-hidden="true" />
              <h3>Posted on Google</h3>
              <p style={{ marginTop: '0.5rem' }}>
                Our Google profile is rated {rating.value} from {rating.count} reviews, as of {longDate(rating.asOf)}.
                Travellers post there directly, and we cannot edit what they write.
              </p>
              <p style={{ marginTop: '0.75rem' }}>
                <a className="note-link" href={site.google.reviews} target="_blank" rel="noopener noreferrer">
                  Read them on Google
                </a>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Ways to check us, one tap away */}
      <section className="section">
        <div className="container">
          <SectionHead title="Check us before you book" />
          <ol className="grid-2 kop-steps">
            {checks.map((c, i) => (
              <li key={c.title} className="stub" style={{ transform: `rotate(${[-0.6, 0.7, -0.4, 0.5][i]}deg)` }}>
                <span className="stub-label">Check {i + 1}</span>
                <strong className="kop-step-title">{c.title}</strong>
                <span className="kop-step-text">{c.text}</span>
              </li>
            ))}
          </ol>
          <div style={{ marginTop: '2rem' }}>
            <WaButton message={defaultWaMessage}>Ask us for traveller references</WaButton>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <SectionHead title="Questions about our reviews" />
          <div className="note fd-faq-note">
            <i className="tape" aria-hidden="true" />
            {reviewFaqs.map((f) => (
              <div key={f.q} className="fd-faq">
                <h3>{f.q}</h3>
                <p>{f.a}</p>
              </div>
            ))}
          </div>
          <p className="fd-region-guide" style={{ marginTop: '1.5rem' }}>
            <Link href="/about/">Meet the team behind IRL</Link>
          </p>
          <p className="fd-region-guide" style={{ marginTop: '0.5rem' }}>
            <Link href="/why-us/">Why travellers choose IRL</Link>
          </p>
        </div>
      </section>

      {/* Every page ends in a conversation */}
      <section className="section">
        <div className="container" style={{ textAlign: 'center' }}>
          <h2>Want to be on this page? Take a trip with us.</h2>
          <div style={{ marginTop: '1.5rem' }}>
            <PlanTripButton />
          </div>
        </div>
      </section>
    </>
  );
}
