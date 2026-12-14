import type { Metadata } from 'next';
import Link from 'next/link';
import { PhotoPrint, SectionHead, WaButton, IconCheck } from '@/components/ui';
import { GroupTourCard } from '@/components/fd';
import { fdAsOf, routeLine, rupees, seasonLabel } from '@/lib/fixed-departures';
import { mealsLine, openDates, type FdGuide } from '@/lib/fd-guides';
import { pageOpenGraph } from '@/lib/seo';
import { siteUrl } from '@/lib/site';

// Literal backslash for the JSON-LD escape, kept out of string literals.
const BACKSLASH = String.fromCharCode(92);

const SMALL_WORDS = new Set(['a', 'and', 'from', 'of', 'the', 'to']);

/** "Japan group tours from Mumbai" becomes "Japan Group Tours from Mumbai", for the page title. */
function titleCase(s: string): string {
  return s
    .split(' ')
    .map((w, i) => (i > 0 && SMALL_WORDS.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}

export function guideMetadata(g: FdGuide): Metadata {
  // The longest form that fits the ~62 characters Google shows.
  const title =
    [
      `${titleCase(g.heading)}: ${g.years} Dates and Prices | IRL`,
      `${titleCase(g.topic)} Group Tours: ${g.years} Dates and Prices | IRL`,
      `${titleCase(g.heading)}, ${g.years} | IRL`,
    ].find((t) => t.length <= 62) ?? `${titleCase(g.heading)} | IRL`;
  const photo = g.tours.find((t) => t.photo)?.photo;
  return {
    title: { absolute: title },
    description: g.description,
    openGraph: pageOpenGraph(`/group-tours/${g.key}/`, {
      title,
      description: g.description,
      images: photo ? [photo] : undefined,
    }),
  };
}

/**
 * A region guide: the answer first (how many tours, from what price, when),
 * then every tour side by side, the tours as passes, and the questions people
 * ask, answered from the data. Built from lib/fd-guides.ts at every sync.
 */
export function RegionGuide({ guide: g }: { guide: FdGuide }) {
  const url = `${siteUrl}/group-tours/${g.key}/`;
  const many = g.tours.length > 1;
  // The cheapest tour's photo, else any tour's: the page opens on a real scene from the region.
  const shown = [g.cheapest, ...g.tours].find((t) => t?.photo) ?? null;
  const h1Size = g.heading.length > 34 ? ' is-long' : '';
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'ItemList',
        name: g.heading,
        url,
        itemListElement: g.tours.map((t, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: `${t.title} (${t.nights} nights)`,
          url: `${siteUrl}/group-tours/${t.slug}/`,
        })),
      },
      {
        '@type': 'FAQPage',
        mainEntity: g.faqs.map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a },
        })),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Home',
            item: `${siteUrl}/`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Group Tours',
            item: `${siteUrl}/group-tours/`,
          },
          { '@type': 'ListItem', position: 3, name: g.label, item: url },
        ],
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, BACKSLASH + 'u003c'),
        }}
      />

      {/* The answer first: how many tours, from what price, and when. */}
      <section className="section fd-hero">
        <div className="container grid-2 fd-hero-grid">
          <div>
            <nav className="hand fd-kicker" aria-label="Breadcrumb">
              <Link href="/group-tours/">Group tours</Link>
              <span className="fd-kicker-step">
                <span aria-hidden="true">/</span>
                <span aria-current="page">{g.label}</span>
              </span>
            </nav>
            <h1 className={`fd-h1${h1Size}`}>{g.heading}</h1>
            <p className="fd-list-lead">{g.lead}</p>
            {g.cheapest ? (
              <p className="stub stub-fare fd-guide-fare">
                <span className="stub-label">From</span>
                <span className="fare-amount">
                  <span className="fare-cur">Rs</span>
                  <span className="fare-num">{rupees(g.cheapest.fromPrice!)}</span>
                  <span className="fare-unit">per person</span>
                </span>
                <span className="fare-basis">On {g.basis}</span>
                <span className="fare-stamp">As on {fdAsOf}</span>
              </p>
            ) : null}
            <div className="fd-hero-cta">
              <a className="btn btn-primary" href="#compare">
                {many ? 'Compare the Tours' : 'See the Tour'}
              </a>
              <WaButton message={`Hi IRL, I want to know about your ${g.topic} group tours.`}>Ask on WhatsApp</WaButton>
            </div>
          </div>
          {shown?.photo ? (
            <PhotoPrint
              src={shown.photo}
              alt={`A scene from the ${shown.title} tour`}
              caption={shown.title}
              ratio="4 / 3"
              priority
              sizes="(max-width: 640px) 100vw, 50vw"
            />
          ) : null}
        </div>
      </section>

      <section className="section fd-guide-sec" id="compare">
        <div className="container">
          <SectionHead
            title={many ? `Compare the ${g.tours.length} tours` : 'The tour at a glance'}
            lead={`Prices are per person on ${g.basis}, as on ${fdAsOf}. Tap a tour for its day plan, hotels and every date.`}
          />
          {g.picks.length ? (
            <ul className="list-plain fd-guide-picks">
              {g.picks.map((p) => (
                <li key={p}>
                  <IconCheck color="var(--lime)" />
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          ) : null}
          <div className="note fd-cmp-note">
            <table className="fd-cmp">
              <caption className="sr-only">
                {g.heading}: nights, departures, meals and starting price per person
              </caption>
              <thead>
                <tr>
                  <th scope="col">Tour</th>
                  <th scope="col">Nights</th>
                  <th scope="col">Departures</th>
                  <th scope="col">Meals included</th>
                  <th scope="col">From, per person</th>
                </tr>
              </thead>
              <tbody>
                {g.tours.map((t) => {
                  const open = openDates(t).length;
                  return (
                    <tr key={t.slug}>
                      <th scope="row" data-label="Tour">
                        <Link href={`/group-tours/${t.slug}/`}>{t.title}</Link>
                        <span className="fd-cmp-sub">{routeLine(t)}</span>
                      </th>
                      <td data-label="Nights">{t.nights} nights</td>
                      <td data-label="Departures">
                        {seasonLabel(t)}
                        <span className="fd-cmp-sub">
                          {open} {open === 1 ? 'date' : 'dates'} open
                        </span>
                      </td>
                      <td data-label="Meals">{mealsLine(t) ?? 'See the tour page'}</td>
                      <td data-label="From" className="fd-cmp-num">
                        {t.fromPrice != null ? `Rs ${rupees(t.fromPrice)}` : 'On request'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="fare-footnote">
            Prices and seats are as on {fdAsOf}. Both change often, so we confirm them on WhatsApp before you pay. GST
            and TCS are extra as applicable.
          </p>
        </div>
      </section>

      <section className="section fd-guide-sec">
        <div className="container">
          <SectionHead title={many ? `The ${g.label} tours` : `The ${g.label} tour`} />
          <div className="grid-cards fd-grid">
            {g.tours.map((t) => (
              <GroupTourCard key={t.slug} tour={t} />
            ))}
          </div>
        </div>
      </section>

      <section className="section fd-guide-sec">
        <div className="container">
          <SectionHead title="Questions people ask" />
          <div className="note fd-faq-note">
            <i className="tape" aria-hidden="true" />
            {g.faqs.map((f) => (
              <div key={f.q} className="fd-faq">
                <h3>{f.q}</h3>
                <p>{f.a}</p>
              </div>
            ))}
          </div>
          <p className="fd-region-guide" style={{ marginTop: '1.5rem' }}>
            <Link href="/group-tours-from-kolhapur/">Joining from Kolhapur? See how it works</Link>
          </p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div
            className="note"
            style={{
              maxWidth: '44rem',
              marginInline: 'auto',
              textAlign: 'center',
              padding: '2.5rem 2rem',
            }}
          >
            <i className="tape" aria-hidden="true" />
            <h2>{many ? 'Not sure which one fits?' : 'Want the seats for your date?'}</h2>
            <p style={{ margin: '0.75rem auto 1.5rem' }}>
              Tell us who is travelling and roughly when. We check the dates and seats and reply on WhatsApp.
            </p>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '0.9rem',
                justifyContent: 'center',
              }}
            >
              <WaButton message={`Hi IRL, I want to know about your ${g.topic} group tours.`}>Ask on WhatsApp</WaButton>
              <Link className="btn btn-ghost" href="/group-tours/" style={{ color: 'var(--ink)' }}>
                See All Group Tours
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
