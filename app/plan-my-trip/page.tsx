import type { Metadata } from 'next';
import { WaButton, IconPhone } from '@/components/ui';
import { site, defaultWaMessage } from '@/lib/site';
import { pageOpenGraph } from '@/lib/seo';
import { PlanForm } from '@/components/plan-form';

export const metadata: Metadata = {
  title: 'Plan My Trip | Tell us your dream trip',
  description:
    'Tell IRL where you want to go, when and how many people. A real person from Kolhapur replies on WhatsApp within 24 hours.',
  // Title and description come from the two above.
  openGraph: pageOpenGraph('/plan-my-trip/'),
};

export default function PlanMyTripPage() {
  return (
    <section className="section" style={{ paddingTop: 'clamp(1.75rem, 4vw, 3rem)' }}>
      {/* The promise on the left, the form on the right, so the form is the
          first screen. On phones the form follows the promise directly and the
          "in a hurry" line comes after it. */}
      <div className="container plan-hero">
        <div className="plan-hero-intro">
          <h1 className="h1-compact">Tell us your dream trip. We will do the rest.</h1>
          <p className="plan-promise">
            Fill this small form. You will hear from us within 24 hours. No spam, no pressure.
          </p>
        </div>

        <PlanForm />

        <div className="plan-hurry">
          <p>In a hurry? WhatsApp us directly or call us. Office open 10 am to 7 pm, all days.</p>
          <div className="plan-hurry-actions">
            <WaButton message={defaultWaMessage}>Plan My Trip on WhatsApp</WaButton>
            <a className="btn btn-ghost" href={site.phoneLink}>
              <IconPhone /> {site.phoneDisplay}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
