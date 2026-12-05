import type { Metadata } from 'next';
import { PlanTripButton } from '@/components/ui';
import { whyBookPoints } from '@/lib/content';
import { pageOpenGraph } from '@/lib/seo';

export const metadata: Metadata = {
  title: { absolute: 'Why Book With IRL' },
  description: 'Seven plain reasons families from Kolhapur and nearby towns book their trips with IRL.',
  openGraph: pageOpenGraph('/why-us/'),
};

const rotations = [-0.8, 0.6, -0.5, 0.7, -0.6, 0.8, -0.4];

export default function WhyUsPage() {
  return (
    <>
      <section className="section" style={{ paddingTop: 'clamp(2.5rem, 6vw, 4.5rem)' }}>
        <div className="container">
          <h1 style={{ marginBottom: '2rem' }}>Why families choose IRL</h1>
          <div className="grid-2">
            {whyBookPoints.map((point, i) => (
              <div
                key={point.title}
                className="note"
                style={
                  i === whyBookPoints.length - 1
                    ? { transform: `rotate(${rotations[i]}deg)`, gridColumn: '1 / -1', maxWidth: '44rem', width: '100%', justifySelf: 'center' }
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
          <div style={{ textAlign: 'center', marginTop: '2.5rem' }}>
            <PlanTripButton />
          </div>
        </div>
      </section>
    </>
  );
}
