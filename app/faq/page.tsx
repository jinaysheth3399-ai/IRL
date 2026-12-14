import type { Metadata } from 'next';
import { IconChevron, WaButton } from '@/components/ui';
import { faqs } from '@/lib/content';
import { defaultWaMessage } from '@/lib/site';
import { pageOpenGraph } from '@/lib/seo';

// Google no longer shows FAQ rich results, but AI assistants read this markup
// when someone asks how booking with IRL works.
const faqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
};

export const metadata: Metadata = {
  title: { absolute: 'Travel Booking FAQs | IRL Kolhapur' },
  description:
    'Plain answers to the twelve questions travellers ask IRL most: booking advance, payments, cancellations, flights, visas, food, senior travel and custom plans.',
  openGraph: pageOpenGraph('/faq/'),
};

export default function FaqPage() {
  return (
    <section className="section" style={{ paddingTop: 'clamp(2.5rem, 6vw, 4.5rem)' }}>
      <div className="container">
        <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd).replace(/</g, String.fromCharCode(92) + 'u003c') }}
      />
        <h1 style={{ marginBottom: '1rem' }}>Travel Booking Questions, Answered</h1>
        <p className="page-lead">
          These are the questions travellers ask before booking a holiday with IRL. Payment, cancellation and visa terms
          can vary by trip, so your written quote shows the exact terms for your booking.
        </p>
        <div className="faq-list">
          {faqs.map((f, i) => (
            <div key={f.q} className="note" style={{ transform: `rotate(${i % 2 === 0 ? -0.35 : 0.4}deg)`, padding: '1.1rem 1.4rem' }}>
              <details className="fold" open={i === 0}>
                <summary>
                  <IconChevron />
                  <h2 className="faq-q">{f.q}</h2>
                </summary>
                <p style={{ paddingTop: '0.6rem', paddingLeft: '1.65rem' }}>{f.a}</p>
              </details>
            </div>
          ))}
          <div style={{ marginTop: '1.5rem' }}>
            <p className="hand" style={{ color: 'var(--marigold)', fontSize: '1.25rem', marginBottom: '0.75rem' }}>
              Did not find your question?
            </p>
            <WaButton message={defaultWaMessage}>Ask on WhatsApp</WaButton>
          </div>
        </div>
      </div>
    </section>
  );
}
