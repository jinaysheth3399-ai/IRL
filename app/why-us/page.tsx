import type { Metadata } from 'next';
import Link from 'next/link';
import { PlanTripButton, SectionHead } from '@/components/ui';
import { faqs, whyBookPoints } from '@/lib/content';
import { pageOpenGraph } from '@/lib/seo';

export const metadata: Metadata = {
  title: { absolute: 'Why Choose IRL for Your Holiday from Kolhapur | IRL' },
  description:
    'Discover how IRL plans customized holidays with a local Kolhapur office, clear inclusions and one person supporting your trip from start to finish.',
  openGraph: pageOpenGraph('/why-us/'),
};

const rotations = [-0.8, 0.6, -0.5, 0.7, -0.6, 0.8, -0.4];

/**
 * The questions a family asks before trusting an agency, answered in the FAQ's
 * own words (lib/content.ts), so this page and /faq/ never say two different
 * things. Picked by question text: a renamed question drops out, it never breaks.
 */
const TRUST_QUESTIONS = [
  'Is my money safe?',
  'Is food included?',
  'Can senior citizens do these trips?',
  'Do trips start from Kolhapur?',
];
const trustFaqs = TRUST_QUESTIONS.map((q) => faqs.find((f) => f.q === q)).filter(
  (f): f is (typeof faqs)[number] => !!f,
);

export default function WhyUsPage() {
  return (
    <>
      <section className="section" style={{ paddingTop: 'clamp(2.5rem, 6vw, 4.5rem)' }}>
        <div className="container">
          <h1 style={{ marginBottom: '1rem' }}>Why Travellers Choose IRL</h1>
          <p className="page-lead">
            A holiday involves more than booking a hotel. Routes, transfers, food preferences, documents and small
            timing decisions can change the entire experience. IRL brings those details into one plan, handled by a
            local team you can meet in Kolhapur.
          </p>
          <div className="grid-2">
            {whyBookPoints.map((point, i) => (
              <div
                key={point.title}
                className="note"
                style={
                  i === whyBookPoints.length - 1
                    ? {
                        transform: `rotate(${rotations[i]}deg)`,
                        gridColumn: '1 / -1',
                        maxWidth: '44rem',
                        width: '100%',
                        justifySelf: 'center',
                      }
                    : { transform: `rotate(${rotations[i]}deg)` }
                }
              >
                <i className="tape" aria-hidden="true" />
                <p className="hand" style={{ color: 'var(--kumkum-deep)', fontWeight: 700, fontSize: '1.05rem' }}>
                  Reason {i + 1}
                </p>
                <h2 className="h3-look" style={{ margin: '0.25rem 0 0.5rem' }}>
                  {point.title}
                </h2>
                <p>{point.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Two ways to travel, said the way the rest of the site says them. */}
      <section className="section">
        <div className="container">
          <SectionHead title="Two ways to travel with IRL" />
          <div className="grid-2">
            <div className="note" style={{ transform: 'rotate(-0.5deg)' }}>
              <i className="tape" aria-hidden="true" />
              <h3>A trip built for your group</h3>
              <p style={{ marginTop: '0.5rem' }}>
                Tell us where, when and who is coming. We plan the route, hotels and days around your group, and send
                the exact price on WhatsApp. Every inclusion and exclusion is in writing before you book.
              </p>
              <p style={{ marginTop: '0.75rem' }}>
                <Link className="note-link" href="/india-trips/">
                  India trips
                </Link>{' '}
                <span aria-hidden="true">/</span>{' '}
                <Link className="note-link" href="/world-trips/">
                  World trips
                </Link>
              </p>
            </div>
            <div className="note" style={{ transform: 'rotate(0.6deg)' }}>
              <i className="tape" aria-hidden="true" />
              <h3>A group tour with fixed dates</h3>
              <p style={{ marginTop: '0.5rem' }}>
                Pick a date and we hold your seats. Flights are from Mumbai unless the trip says otherwise, and we can
                arrange your travel from Kolhapur to the airport. Each tour lists its price, dates and what is included.
              </p>
              <p style={{ marginTop: '0.75rem' }}>
                <Link className="note-link" href="/group-tours/">
                  All group tours
                </Link>{' '}
                <span aria-hidden="true">/</span>{' '}
                <Link className="note-link" href="/group-tours-from-kolhapur/">
                  Joining from Kolhapur
                </Link>
              </p>
            </div>
          </div>
        </div>
      </section>

      {trustFaqs.length ? (
        <section className="section">
          <div className="container">
            <SectionHead title="Questions families ask before booking" />
            <div className="note fd-faq-note">
              <i className="tape" aria-hidden="true" />
              {trustFaqs.map((f) => (
                <div key={f.q} className="fd-faq">
                  <h3>{f.q}</h3>
                  <p>{f.a}</p>
                </div>
              ))}
            </div>
            <p className="fd-region-guide" style={{ marginTop: '1.5rem' }}>
              <Link href="/faq/">All {faqs.length} questions and answers</Link>
            </p>
            <div style={{ textAlign: 'center', marginTop: '2.5rem' }}>
              <PlanTripButton />
            </div>
          </div>
        </section>
      ) : null}
    </>
  );
}
