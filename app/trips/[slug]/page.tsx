import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PhotoPrint, PlanTripButton, SectionHead, TripCard, IconCheck, IconMinus, IconChevron } from '@/components/ui';
import { destinations, getDestination, indiaTrips, worldTrips, waMessageFor } from '@/lib/destinations';
import { fare, GROUP_NOTE, PRICES_VALID_UNTIL, PRICES_VALID_UNTIL_LABEL } from '@/lib/price';
import { site, siteUrl } from '@/lib/site';
import Link from 'next/link';
import { groupTours, REGION_FOR_DESTINATION } from '@/lib/fixed-departures';

// Literal backslash for the JSON-LD escape; kept out of string literals so no
// build step can eat it.
const BACKSLASH = String.fromCharCode(92);

export function generateStaticParams() {
  return destinations.map((d) => ({ slug: d.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const d = getDestination(slug);
  if (!d) return {};
  const title = `${d.name} Tour Package from Kolhapur | ${d.durationShort} | IRL`;
  const description = `${d.heroLine} Planned from Kolhapur. Exact price on WhatsApp.`;
  return {
    title: { absolute: title },
    description,
    openGraph: { title, description, images: [d.photo] },
  };
}

const cardRotations = [-0.8, 0.6, -0.5, 0.7];
const moreRotations = [-1.5, 1.2, -0.8];

function splitDay(line: string) {
  const i = line.indexOf(':');
  if (i === -1) return { label: '', rest: line };
  return { label: line.slice(0, i), rest: line.slice(i + 1).trim() };
}

export default async function TripPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const d = getDestination(slug);
  if (!d) notFound();

  const pool = d.region === 'india' ? indiaTrips : worldTrips;
  const idx = pool.findIndex((x) => x.slug === d.slug);
  const more = [1, 2, 3].map((o) => pool[(idx + o) % pool.length]);

  const f = fare(d.priceFrom);

  // Thailand has group tours with fixed dates and flights. Say so here, once.
  const fdRegion = REGION_FOR_DESTINATION[d.slug];
  const fdCount = fdRegion ? groupTours.filter((t) => t.region === fdRegion).length : 0;

  /* Kashmir's groupNote IS the shared caveat, verbatim. The CTA now carries it
     against the number, so Trip options must not print the same sentence twice.
     Every other destination keeps its own note where it renders today: Kerala's
     is a honeymoon offer and Dubai's is about visas, so neither belongs under a
     price. */
  const ownNote = d.groupNote === GROUP_NOTE ? undefined : d.groupNote;

  /* Bound to the price, not to groupNote. Eight of the thirteen priced
     destinations have no groupNote, and a from-price without this line
     misleads a couple by roughly 25 percent. */
  const fareCaveat = f ? GROUP_NOTE : null;

  /* Product with an AggregateOffer: lowPrice is exactly what a "from" rate is,
     so the schema never claims the anchor is the final quote. The basis and the
     flights exclusion ride in the description for the same honesty reason the
     visible stub carries them. Unpriced destinations get no offer at all. */
  const pageUrl = `${siteUrl}/trips/${d.slug}/`;

  /* The questions people type about a trip, each answered in full from the
     trip's own data, so the page and an AI summary of it can only agree. No
     fact here exists anywhere but lib/destinations.ts. */
  const answers = [
    { q: `When is the best time to visit ${d.name}?`, a: d.bestTime },
    {
      q: `How many days do I need for ${d.name}?`,
      a: `The standard IRL plan for ${d.name} is ${d.duration}.${d.altDuration ? ` ${d.altDuration}` : ''} We can make it longer or shorter for your group.`,
    },
    {
      q: `What is included in the ${d.name} tour package?`,
      a: `Included: ${d.included.join(', ')}. Not included: ${d.notIncluded.join(', ')}.`,
    },
    { q: `Who is the ${d.name} trip good for?`, a: `${d.goodFor.join(', ')}. ${d.intro}` },
    {
      q: `How do I get the price for a ${d.name} trip?`,
      a: `Tell IRL your travel month and how many people are going. We send the exact price for your group on WhatsApp within 24 hours. Flights are quoted separately.`,
    },
    {
      q: `Can I book a ${d.name} trip from Kolhapur?`,
      a: `Yes. IRL (In Real Life) plans and books it from its office at Trade Center, Station Road, Kolhapur. We book your flights from any airport, including Kolhapur, Pune, Mumbai, Belgaum and Goa.`,
    },
  ];
  const region = d.region === 'india' ? 'India Trips' : 'World Trips';
  const regionPath = d.region === 'india' ? '/india-trips/' : '/world-trips/';
  const tripJsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        // A trip with a published rate is a Product with an offer. Without one it
        // is a TouristTrip: a Product with no offer is invalid markup.
        '@type': d.priceFrom ? 'Product' : 'TouristTrip',
        name: `${d.name} Tour Package from Kolhapur (${d.durationShort})`,
        description: d.priceFrom
          ? `${d.heroLine} From ${f!.currency} ${f!.amount} ${f!.unit}, based on ${f!.basis}, flights not included. Exact price on WhatsApp.`
          : `${d.heroLine} Exact price on WhatsApp.`,
        image: `${siteUrl}${d.photo}`,
        url: pageUrl,
        ...(d.priceFrom
          ? { brand: { '@type': 'Brand', name: site.fullName } }
          : {
              provider: { '@id': `${siteUrl}/#agency` },
              touristType: d.goodFor,
              ...(d.days
                ? {
                    itinerary: {
                      '@type': 'ItemList',
                      itemListElement: d.days.map((line, i) => ({ '@type': 'ListItem', position: i + 1, name: line })),
                    },
                  }
                : {}),
            }),
        ...(d.priceFrom
          ? {
              offers: {
                '@type': 'AggregateOffer',
                lowPrice: Number(d.priceFrom.amount.replace(/,/g, '')),
                priceCurrency: d.priceFrom.currency,
                // The same date the visible stamp prints, so the markup can never
                // claim a price is current after the page says it has lapsed.
                priceValidUntil: PRICES_VALID_UNTIL,
                availability: 'https://schema.org/InStock',
                url: pageUrl,
              },
            }
          : {}),
      },
      {
        '@type': 'FAQPage',
        mainEntity: answers.map((qa) => ({
          '@type': 'Question',
          name: qa.q,
          acceptedAnswer: { '@type': 'Answer', text: qa.a },
        })),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${siteUrl}/` },
          { '@type': 'ListItem', position: 2, name: region, item: `${siteUrl}${regionPath}` },
          { '@type': 'ListItem', position: 3, name: d.name, item: pageUrl },
        ],
      },
    ],
  };

  const planNote =
    ownNote ??
    d.daysSummary ??
    `${d.duration}. Tell us your group size and month, and we send the full day-wise plan on WhatsApp.`;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(tripJsonLd).replace(/</g, BACKSLASH + 'u003c') }}
      />
      {/* Opening spread: the album page for this trip */}
      <section className="section" style={{ paddingTop: 'clamp(2.5rem, 6vw, 4.5rem)' }}>
        <div className="container grid-2" style={{ alignItems: 'center', gap: '3rem' }}>
          <div>
            {/* Tells the phone action bar and the later prompt what this page is about. */}
            <h1 data-enquiry-destination={d.name}>
              {d.name} <span className="h1-sub">Tour Package from Kolhapur</span>
            </h1>
            <p style={{ marginTop: '1rem', color: 'var(--cream-soft)', fontSize: '1.15rem' }}>{d.heroLine}</p>
            <span className="sr-only">Good for:</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', marginTop: '1.5rem' }}>
              {d.goodFor.map((g) => (
                <span key={g} className="tag">
                  {g}
                </span>
              ))}
            </div>
          </div>
          <PhotoPrint
            src={d.photo}
            alt={`A scene from ${d.name}`}
            caption={d.caption}
            rotate={-1.5}
            ratio="4 / 3"
            priority
            sizes="(max-width: 640px) 100vw, 50vw"
          />
        </div>
      </section>

      {/* Facts as ticket stubs, then the intro */}
      <section className="section" style={{ paddingTop: '2.5rem' }}>
        <div className="container">
          {/* Two facts without a price, three with. The unpriced layout is the
              shipping default, not a fallback. */}
          <div className={f ? 'grid-3' : 'grid-2'} style={{ gap: '1rem' }}>
            <p className="stub" style={{ transform: 'rotate(-0.6deg)', margin: 0 }}>
              <span className="stub-label">Best time to go</span>
              {d.bestTime}
            </p>
            <p className="stub" style={{ transform: 'rotate(0.8deg)', margin: 0 }}>
              <span className="stub-label">Duration</span>
              {d.duration}
              {d.altDuration ? (
                <>
                  <br />
                  {d.altDuration}
                </>
              ) : null}
            </p>
            {f ? (
              <p className="stub stub-fare" style={{ transform: 'rotate(-0.4deg)', margin: 0 }}>
                <span className="stub-label">From</span>
                <span className="fare-amount">
                  <span className="fare-cur">{f.currency}</span>
                  <span className="fare-num">{f.amount}</span>
                  <span className="fare-unit">{f.unit}</span>
                </span>
                <span className="fare-basis">Based on {f.basis}</span>
                <span className="fare-excl">
                  <IconMinus />
                  <span>Flights not included</span>
                </span>
                <span className="fare-stamp">Valid till {PRICES_VALID_UNTIL_LABEL}</span>
              </p>
            ) : null}
          </div>
          <p style={{ marginTop: '1.75rem', fontSize: '1.1rem' }}>{d.intro}</p>
          {/* With no brochure price on the page, asking for it is the first action. */}
          {!f ? (
            <div style={{ marginTop: '1.5rem' }}>
              <PlanTripButton destination={d.name}>Request Pricing</PlanTripButton>
            </div>
          ) : null}
          {fdCount > 0 ? (
            <p style={{ marginTop: '1.25rem', color: 'var(--cream-soft)' }}>
              Want fixed dates with flights from Mumbai included?{' '}
              <Link href={`/group-tours/#${fdRegion}`}>See our {d.name} group tours</Link>.
            </p>
          ) : null}
        </div>
      </section>

      {/* Trip options */}
      <section className="section">
        <div className="container">
          <SectionHead title="Trip options" lead="Every trip is planned for your group. The exact price comes on WhatsApp." />
          {d.tiers.length > 0 ? (
            <div className="grid-3">
              {d.tiers.map((t, i) => (
                <div key={t.name} className="note" style={{ transform: `rotate(${cardRotations[i % cardRotations.length]}deg)` }}>
                  <i className="tape" aria-hidden="true" />
                  <h3>{t.name}</h3>
                  <p style={{ marginTop: '0.5rem' }}>{t.note}</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="note" style={{ maxWidth: '44rem', transform: 'rotate(-0.5deg)' }}>
              <i className="tape" aria-hidden="true" />
              <h3>Your plan</h3>
              <p style={{ marginTop: '0.5rem' }}>{planNote}</p>
            </div>
          )}
          {d.tiers.length > 0 && ownNote ? (
            <p className="hand" style={{ color: 'var(--marigold)', fontSize: '1.15rem', marginTop: '1.5rem' }}>{ownNote}</p>
          ) : null}
          {/* The one message this section must land: nothing here is fixed. A
              stamped paper note with its own headline, not a footnote. */}
          <div className="note" style={{ maxWidth: '44rem', marginTop: '1.75rem', transform: 'rotate(-0.4deg)' }}>
            <i className="tape" aria-hidden="true" />
            <span className="stamp">We customize</span>
            <h3>A starting point, not a fixed package.</h3>
            <p style={{ marginTop: '0.5rem' }}>
              Every {d.name} itinerary here is our standard plan. More days, better hotels, another route, special food.
              Tell us what to change and we build the trip around your group.
            </p>
          </div>
          <div style={{ marginTop: '1.75rem' }}>
            <PlanTripButton destination={d.name}>Customize My {d.name} Trip</PlanTripButton>
          </div>
        </div>
      </section>

      {/* Day-wise plan */}
      {d.days ? (
        <section className="section">
          <div className="container">
            <div className="note" style={{ maxWidth: '56rem' }}>
              <i className="tape" aria-hidden="true" />
              <span className="stamp">Standard plan</span>
              <details className="fold" open>
                <summary>
                  <h3 style={{ fontSize: '1.25rem' }}>{d.daysTitle}</h3>
                  <IconChevron />
                </summary>
                <ul className="diary" style={{ marginTop: '0.75rem' }}>
                  {d.days.map((line) => {
                    const { label, rest } = splitDay(line);
                    return (
                      <li key={line}>
                        {label ? <span className="d">{label}</span> : null}
                        <span>{rest}</span>
                      </li>
                    );
                  })}
                </ul>
              </details>
            </div>
          </div>
        </section>
      ) : d.daysSummary ? (
        <section className="section">
          <div className="container">
            <div className="note" style={{ maxWidth: '56rem' }}>
              <i className="tape" aria-hidden="true" />
              <h3>Your days, in short</h3>
              <p style={{ marginTop: '0.5rem' }}>{d.daysSummary}</p>
            </div>
          </div>
        </section>
      ) : null}

      {/* Included and not included */}
      <section className="section">
        <div className="container grid-2">
          <div className="note" style={{ transform: 'rotate(-0.4deg)' }}>
            <h3>What is included</h3>
            <ul className="list-plain" style={{ marginTop: '0.6rem' }}>
              {d.included.map((item) => (
                <li key={item}>
                  <IconCheck />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="note" style={{ transform: 'rotate(0.5deg)' }}>
            <h3>What is not included</h3>
            <ul className="list-plain" style={{ marginTop: '0.6rem' }}>
              {d.notIncluded.map((item) => (
                <li key={item}>
                  <IconMinus />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Things to know */}
      <section className="section">
        <div className="container">
          <div className="note" style={{ maxWidth: '56rem' }}>
            <i className="tape" aria-hidden="true" />
            <h3 className="hand" style={{ color: 'var(--kumkum-deep)', fontWeight: 700, fontSize: '1.15rem' }}>
              Things to know
            </h3>
            {d.thingsToKnow.map((item) => (
              <p key={item} style={{ marginTop: '0.6rem' }}>
                {item}
              </p>
            ))}
          </div>
        </div>
      </section>

      {/* Quick answers: the page's facts as questions, for people and for AI search */}
      <section className="section">
        <div className="container">
          <SectionHead title={`${d.name}: quick answers`} />
          <div style={{ maxWidth: '52rem', display: 'grid', gap: '1rem' }}>
            {answers.map((qa, i) => (
              <div key={qa.q} className="note" style={{ transform: `rotate(${i % 2 === 0 ? -0.35 : 0.4}deg)`, padding: '1.1rem 1.4rem' }}>
                <details className="fold" open={i === 0}>
                  <summary>
                    <IconChevron />
                    <h3 style={{ fontWeight: 700, fontSize: '1.08rem', fontFamily: 'inherit', letterSpacing: 0 }}>{qa.q}</h3>
                  </summary>
                  <p style={{ paddingTop: '0.6rem', paddingLeft: '1.65rem' }}>{qa.a}</p>
                </details>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* More pages from this album */}
      <section className="section">
        <div className="container">
          <SectionHead title="More trips like this" />
          <div className="grid-3">
            {more.map((m, i) => (
              <TripCard
                key={m.slug}
                slug={m.slug}
                name={m.name}
                durationShort={m.durationShort}
                photo={m.photo}
                code={m.code}
                fare={fare(m.priceFrom)}
                rotate={moreRotations[i % moreRotations.length]}
              />
            ))}
          </div>
          {more.some((m) => m.priceFrom) ? (
            <p className="fare-footnote">From prices are group rates, valid till {PRICES_VALID_UNTIL_LABEL}.</p>
          ) : null}
        </div>
      </section>

      {/* Final CTA */}
      <section className="section">
        <div className="container">
          <div className="note" style={{ maxWidth: '44rem', marginInline: 'auto', textAlign: 'center', padding: '2.5rem 2rem' }}>
            <i className="tape" aria-hidden="true" />
            <h2>{f ? 'Get your exact price.' : `Request the price for your ${d.name} trip.`}</h2>
            {f ? (
              <>
                <p className="fare-recall hand">
                  From {f.currency} {f.amount} {f.unit}, {f.basis}. Flights extra.
                </p>
                <div className="fare-rule" aria-hidden="true" />
              </>
            ) : null}
            {fareCaveat ? <p className="fare-caveat">{fareCaveat}</p> : null}
            <p style={{ margin: '0.75rem auto 1.5rem' }}>Tell us your month and group size. We send the full plan on WhatsApp.</p>
            <PlanTripButton destination={d.name}>{f ? `Get My ${d.name} Price` : 'Request Pricing'}</PlanTripButton>
          </div>
        </div>
      </section>
    </>
  );
}
