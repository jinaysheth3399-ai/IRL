import type { Metadata } from 'next';
import { WaButton, IconPhone } from '@/components/ui';
import { site, defaultWaMessage } from '@/lib/site';
import { pageOpenGraph } from '@/lib/seo';
import { EnquiryForm } from '@/components/enquiry-form';
import { NoScriptNote, groupTourBases } from '@/components/plan-form';

export const metadata: Metadata = {
  title: 'Contact IRL Travel Agency in Kolhapur',
  description:
    'Call, WhatsApp, email, or walk into the IRL office in Kolhapur. Open Monday to Sunday, 10 am to 7 pm. Come plan your trip face to face.',
  // Title and description come from the two above.
  openGraph: pageOpenGraph('/contact/'),
};

const factLabel = { color: 'var(--kumkum-deep)', fontWeight: 700, fontSize: '1.02rem' } as const;

export default function ContactPage() {
  return (
    <section className="section" style={{ paddingTop: 'clamp(1.75rem, 4vw, 3rem)' }}>
      <div className="container">
        <h1 className="h1-compact contact-title">Contact Our Travel Agency in Kolhapur</h1>
        <p className="contact-lead">Come, let&rsquo;s plan your trip over a cup of tea.</p>
      </div>

      {/* The ways to reach us and the form side by side, the map under the
          facts. On phones: facts, form, then map. */}
      <div className="container contact-grid">
        <div className="contact-facts">
          <div className="note" style={{ padding: '1.9rem 1.75rem' }}>
            <i className="tape" aria-hidden="true" />
            <dl style={{ display: 'grid', gap: '1.15rem' }}>
              <div>
                <dt className="hand" style={factLabel}>
                  Office
                </dt>
                <dd>{site.address}</dd>
              </div>
              <div>
                <dt className="hand" style={factLabel}>
                  Call
                </dt>
                <dd>
                  <a
                    href={site.phoneLink}
                    style={{
                      fontFamily: 'var(--font-display), serif',
                      fontSize: '1.7rem',
                      color: 'var(--kumkum-deep)',
                      textDecoration: 'none',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      minHeight: 44,
                    }}
                  >
                    <IconPhone size={22} /> {site.phoneDisplay}
                  </a>
                </dd>
              </div>
              <div>
                <dt className="hand" style={factLabel}>
                  WhatsApp
                </dt>
                <dd style={{ paddingTop: '0.35rem' }}>
                  <WaButton message={defaultWaMessage}>Chat Now</WaButton>
                </dd>
              </div>
              <div>
                <dt className="hand" style={factLabel}>
                  Email
                </dt>
                <dd>
                  <a
                    href={`mailto:${site.email}`}
                    style={{
                      color: 'var(--kumkum-deep)',
                      textDecorationColor: 'rgba(74, 112, 0, 0.5)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      minHeight: 44,
                    }}
                  >
                    {site.email}
                  </a>
                </dd>
              </div>
              <div>
                <dt className="hand" style={factLabel}>
                  Timings
                </dt>
                <dd>{site.timings}</dd>
              </div>
            </dl>
          </div>
          <p style={{ marginTop: '1.25rem', color: 'var(--cream-soft)' }}>{site.landmarkLine}</p>
        </div>

        <div className="note contact-form-card">
          <i className="tape" aria-hidden="true" />
          <h2>Or tell us your trip here.</h2>
          <NoScriptNote />
          <EnquiryForm source="contact" bases={groupTourBases()} />
        </div>

        <div className="print contact-map">
          <i className="corner tl" aria-hidden="true" />
          <i className="corner tr" aria-hidden="true" />
          <i className="corner bl" aria-hidden="true" />
          <i className="corner br" aria-hidden="true" />
          {/* The listing itself, not an address search: Google's own card in the
              top-left now carries the name, address, rating and directions, so
              nothing is laid over it. */}
          <div className="frame">
            <iframe
              src={site.google.embed}
              title="In Real Life on Google Maps"
              style={{ border: 0, display: 'block', width: '100%', height: 380 }}
              loading="lazy"
            />
          </div>
          <p className="caption">Our office in Kolhapur. Walk in any day.</p>
        </div>
      </div>
    </section>
  );
}
