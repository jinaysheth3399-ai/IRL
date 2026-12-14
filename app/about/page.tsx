import type { Metadata } from 'next';
import { SectionHead, PlanTripButton, WaButton } from '@/components/ui';
import { aboutEnglish, founder } from '@/lib/content';
import { siteUrl, defaultWaMessage } from '@/lib/site';
import { pageOpenGraph } from '@/lib/seo';

// The founder as a person the business markup can point to (see app/layout.tsx).
const founderJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  '@id': `${siteUrl}/about/#founder`,
  name: founder.name,
  jobTitle: 'Founder',
  image: `${siteUrl}${founder.photo}`,
  description: founder.story[0],
  worksFor: { '@id': `${siteUrl}/#agency` },
  url: `${siteUrl}/about/`,
};

export const metadata: Metadata = {
  title: { absolute: 'About IRL | Local Travel Agency in Kolhapur' },
  description:
    'In Real Life (IRL) is a travel agency in Kolhapur for custom holidays across India and abroad, and group tours with fixed dates. Walk in and plan face to face.',
  openGraph: pageOpenGraph('/about/'),
};

export default function AboutPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(founderJsonLd).replace(/</g, String.fromCharCode(92) + 'u003c') }}
      />
      {/* Our story, in plain words */}
      <section className="section" style={{ paddingTop: 'clamp(2.5rem, 6vw, 4.5rem)' }}>
        <div className="container">
          <p className="hand page-kicker">We are IRL. In Real Life.</p>
          <h1 style={{ marginBottom: '1.25rem' }}>About In Real Life</h1>
          <div style={{ maxWidth: '68ch' }}>
            <p className="about-what">
              In Real Life (IRL) is a travel agency in Kolhapur. We plan custom holidays across India and abroad, and
              offer group tours with fixed dates.
            </p>
            {aboutEnglish.map((para, i) =>
              i === aboutEnglish.length - 1 ? (
                <p
                  key={para}
                  className="hand"
                  style={{ marginTop: '1.5rem', color: 'var(--marigold)', fontSize: '1.55rem', fontWeight: 700, lineHeight: 1.35 }}
                >
                  {para}
                </p>
              ) : (
                <p key={para} style={{ marginTop: i === 0 ? 0 : '1rem', color: 'var(--cream)' }}>
                  {para}
                </p>
              )
            )}
          </div>
        </div>
      </section>

      {/* Founder: the real face and the real record */}
      <section className="section">
        <div className="container">
          <SectionHead title="The person behind IRL" />
          <div className="grid-2 founder-grid">
            <figure className="print founder-print">
              <i className="corner tl" aria-hidden="true" />
              <i className="corner tr" aria-hidden="true" />
              <i className="corner bl" aria-hidden="true" />
              <i className="corner br" aria-hidden="true" />
              <div className="frame" style={{ aspectRatio: '4 / 5' }}>
                <img
                  src={founder.photo}
                  alt={`${founder.name}, ${founder.role}`}
                  loading="lazy"
                  sizes="(max-width: 640px) 100vw, 380px"
                />
              </div>
              <figcaption className="caption">{founder.role}</figcaption>
            </figure>

            <div>
              <p className="founder-name">{founder.name}</p>
              <p className="founder-lead">{founder.lead}</p>
              {founder.story.map((para) => (
                <p key={para} className="founder-story">
                  {para}
                </p>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Numbers strip: owner-supplied and true. The traveller count is the team's
          record across their years in the trade, and the label says so. */}
      <section className="section">
        <div className="container">
          <SectionHead title="The numbers so far" />
          <div className="about-stats">
            {[
              '30+ countries travelled',
              '1,00,000+ travellers served by our team',
              '20 years combined in travel',
              '1 city we call home',
            ].map((line, i) => {
              // The figure is everything before the first space; the words after
              // it become its label. The sentence still reads whole to a screen
              // reader because the space stays between the two.
              const cut = line.indexOf(' ');
              return (
                <p
                  key={line}
                  className="stub about-stat"
                  style={{ transform: `rotate(${[-1, 0.8, -0.6, 1.2][i]}deg)` }}
                >
                  <span className="about-stat-num">{line.slice(0, cut)}</span>{' '}
                  <span className="about-stat-label">{line.slice(cut + 1)}</span>
                </p>
              );
            })}
          </div>
          <p className="hand" style={{ marginTop: '1.5rem', color: 'var(--cream-soft)', fontSize: '1.1rem' }}>
            Real numbers only. These update as they grow.
          </p>
        </div>
      </section>

      {/* Every page ends in a conversation */}
      <section className="section">
        <div className="container">
          <div className="note page-close">
            <i className="tape" aria-hidden="true" />
            <h2>Come and plan your trip with us.</h2>
            <p>Walk into our office in Kolhapur, or start with one message.</p>
            <div className="page-close-actions">
              <PlanTripButton />
              <WaButton message={defaultWaMessage}>Chat on WhatsApp</WaButton>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
