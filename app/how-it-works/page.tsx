import type { Metadata } from 'next';
import Link from 'next/link';
import { PlanTripButton, SectionHead } from '@/components/ui';
import { faqs, howItWorksFull } from '@/lib/content';
import { pageOpenGraph } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'How IRL Plans Your Custom Holiday',
  description:
    'See how IRL turns your dates, group size, preferences and budget into a day-wise holiday plan, bookings and support throughout your trip.',
  openGraph: pageOpenGraph('/how-it-works/'),
};

const rotations = [-1, 0.8, -0.7, 1.1, -0.9, 0.6];

/** Group tours skip the planning: the dates and hotels are already set, the flights too on most (the Egypt tours are land only). */
const groupSteps = [
  'Pick a tour and a date. Every tour page lists its dates and prices.',
  'We check the seats and confirm the price on WhatsApp before you pay.',
  'Flights are from Mumbai unless the trip says otherwise. We can arrange your travel from Kolhapur to the airport.',
  'Your tour is booked through our Kolhapur office, with one person to call.',
];

/** Money and changes, in the FAQ's own words (lib/content.ts), picked by question text. */
const MONEY_QUESTIONS = [
  'How much advance do I pay to book?',
  'Can I pay in parts?',
  'Can you change the plan for me?',
  'What if I cancel?',
];
const moneyFaqs = MONEY_QUESTIONS.map((q) => faqs.find((f) => f.q === q)).filter(
  (f): f is (typeof faqs)[number] => !!f,
);

export default function HowItWorksPage() {
  return (
    <>
      <section className="section" style={{ paddingTop: 'clamp(2.5rem, 6vw, 4.5rem)' }}>
        <div className="container" style={{ maxWidth: '52rem', textAlign: 'center' }}>
          <p className="hand page-kicker" style={{ marginInline: 'auto' }}>
            From one message to your trip
          </p>
          <h1 className="h1-compact">How We Plan Your Holiday</h1>
          <p className="page-lead" style={{ marginInline: 'auto', marginTop: '1rem' }}>
            Start with your destination, dates, group size and preferences. IRL turns those details into a day-wise
            route, revises it with you, confirms the bookings and stays connected while you travel.
          </p>
        </div>
      </section>

      <section className="section" style={{ paddingTop: '1rem' }}>
        <div className="container">
          <ol style={{ listStyle: 'none', maxWidth: '52rem', marginInline: 'auto', display: 'grid', gap: '2.25rem' }}>
            {howItWorksFull.map((step, i) => (
              <li
                key={step.title}
                className="note"
                style={{
                  transform: `rotate(${rotations[i % rotations.length]}deg)`,
                  width: 'min(100%, 42rem)',
                  justifySelf: i % 2 ? 'end' : 'start',
                }}
              >
                <i className="tape" aria-hidden="true" />
                <p className="hand" style={{ color: 'var(--kumkum-deep)', fontWeight: 700, fontSize: '1.05rem' }}>
                  Step {i + 1}
                </p>
                <h2 className="h3-look" style={{ margin: '0.25rem 0 0.5rem' }}>
                  {step.title}
                </h2>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section">
        <div className="container" style={{ maxWidth: '52rem' }}>
          <SectionHead
            title="Group tours work differently"
            lead="The dates and hotels of a group tour are already set, and on most tours the flights too, so there is no plan to build. This is how booking one works."
          />
          <ol className="kop-steps" style={{ display: 'grid', gap: '1rem' }}>
            {groupSteps.map((s, i) => (
              <li key={s} className="stub" style={{ transform: `rotate(${[-0.5, 0.6, -0.4, 0.5][i]}deg)` }}>
                <span className="stub-label">Step {i + 1}</span>
                <span className="kop-step-text">{s}</span>
              </li>
            ))}
          </ol>
          <p className="fd-region-guide" style={{ marginTop: '1.5rem' }}>
            <Link href="/group-tours/">See the group tours</Link> <span aria-hidden="true">/</span>{' '}
            <Link href="/group-tours-from-kolhapur/">Joining from Kolhapur</Link>
          </p>
        </div>
      </section>

      {moneyFaqs.length ? (
        <section className="section">
          <div className="container">
            <SectionHead title="Payments and changes" />
            <div className="note fd-faq-note">
              <i className="tape" aria-hidden="true" />
              {moneyFaqs.map((f) => (
                <div key={f.q} className="fd-faq">
                  <h3>{f.q}</h3>
                  <p>{f.a}</p>
                </div>
              ))}
            </div>
            <p className="fd-region-guide" style={{ marginTop: '1.5rem' }}>
              <Link href="/faq/">All {faqs.length} questions and answers</Link>
            </p>
          </div>
        </section>
      ) : null}

      <section className="section">
        <div className="container">
          <div
            className="note"
            style={{ maxWidth: '44rem', marginInline: 'auto', textAlign: 'center', padding: '2.5rem 2rem' }}
          >
            <i className="tape" aria-hidden="true" />
            <h2>Start with one message.</h2>
            <div style={{ marginTop: '1.25rem' }}>
              <PlanTripButton>Start With One Message</PlanTripButton>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
