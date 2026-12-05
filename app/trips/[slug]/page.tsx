import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  PhotoPrint,
  PlanTripButton,
  SectionHead,
  TripCard,
  WaButton,
  IconCheck,
  IconMinus,
  IconChevron,
  IconPlane,
} from '@/components/ui';
import { destinations, getDestination, indiaTrips, worldTrips } from '@/lib/destinations';
import { fare, GROUP_NOTE, PRICES_VALID_UNTIL, PRICES_VALID_UNTIL_LABEL } from '@/lib/price';
import { site, siteUrl } from '@/lib/site';
import { pageOpenGraph } from '@/lib/seo';
import Link from 'next/link';
import { groupTours, REGION_FOR_DESTINATION } from '@/lib/fixed-departures';
import { CreditLine, creditFor } from '@/components/photo-credit';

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
    openGraph: pageOpenGraph(`/trips/${d.slug}/`, { title, description, images: [d.photo] }),
  };
}

const moreRotations = [-1.5, 1.2, -0.8, 1];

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
  // Four, so the grid is always full: two rows of two on phones, one row of
  // four where it has four columns.
  const more = [1, 2, 3, 4].map((o) => pool[(idx + o) % pool.length]);
  const heroCredit = creditFor(d.photo);
  const moreCredits = more.flatMap((m) => {
    const c = creditFor(m.photo);
    return c ? [{ name: m.name, credit: c }] : [];
  });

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
    `${d.duration}. Tell us how many people are going and we send the full day-wise plan on WhatsApp.`;

  // The visible trail. The markup above keeps its own wording for search.
  const crumbRegion = d.region === 'india' ? 'India trips' : 'World trips';
  const waAsk = `Hi IRL, I want to know more about the ${d.name} trip.`;
  // One label for the price action everywhere on the page (and on the trip
  // lists), priced trip or not.
  const priceLabel = 'Request Pricing';

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(tripJsonLd).replace(/</g, BACKSLASH + 'u003c') }}
      />
      {/* Opening spread: where you are, what the trip is, and the two ways to ask.
          The actions sit in the first screen on a laptop and on a phone. */}
      <section className="section trip-hero">
        <div className="container grid-2 trip-hero-grid">
          <div>
            <nav className="trip-crumbs" aria-label="Breadcrumb">
              <ol>
                <li>
                  <Link href={regionPath}>{crumbRegion}</Link>
                </li>
                <li aria-current="page">{d.name}</li>
              </ol>
            </nav>
            {/* Tells the phone action bar and the later prompt what this page is about. */}
            <h1 data-enquiry-destination={d.name}>
              {d.name} <span className="h1-sub">Tour Package from Kolhapur</span>
            </h1>
            <p className="trip-hero-line">{d.heroLine}</p>
            <span className="sr-only">Good for:</span>
            <div className="trip-tags">
              {d.goodFor.map((g) => (
                <span key={g} className="tag">
                  {g}
                </span>
              ))}
            </div>
            <div className="trip-actions">
              <PlanTripButton destination={d.name}>{priceLabel}</PlanTripButton>
              <WaButton message={waAsk}>Ask on WhatsApp</WaButton>
            </div>
          </div>
          <div className="trip-hero-photo">
            <PhotoPrint
              src={d.photo}
              alt={`A scene from ${d.name}`}
              caption={d.caption}
              ratio="4 / 3"
              priority
              sizes="(max-width: 640px) 100vw, 50vw"
            />
            {heroCredit ? <CreditLine credit={heroCredit} /> : null}
          </div>
        </div>
      </section>

      {/* The body: one reading column, and beside it from 1100px a boarding pass
          that stays in view. Narrower screens get the pass's facts inline, right
          under the opening spread, where the fact stubs used to be. */}
      <div className="section trip-body">
        <div className="container trip-layout">
          <aside className={f ? 'trip-pass has-fare' : 'trip-pass'} aria-label={`${d.name} trip summary`}>
            <div className="trip-pass-head">
              <p className="trip-pass-route hand">
                <span className="trip-pass-code">
                  KLH <IconPlane size={14} color="var(--leaf)" /> {d.code}
                </span>
                <span className="trip-pass-short">{d.durationShort}</span>
              </p>
              <p className="trip-pass-name">{d.name}</p>
            </div>
            <dl className="trip-pass-facts">
              <div>
                <dt>Duration</dt>
                <dd>
                  {d.duration}
                  {d.altDuration ? <span className="trip-pass-alt">{d.altDuration}</span> : null}
                </dd>
              </div>
              <div>
                <dt>Best time to go</dt>
                <dd>{d.bestTime}</dd>
              </div>
              <div className="trip-pass-goodfor">
                <dt>Good for</dt>
                <dd>{d.goodFor.join(', ')}</dd>
              </div>
              {/* The fare stub. Only a published brochure rate reaches it, always
                  with its group basis, the flights line and the valid-till stamp. */}
              {f ? (
                <div className="trip-pass-fare">
                  <dt>From</dt>
                  <dd>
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
                  </dd>
                </div>
              ) : null}
            </dl>
            {/* Paper, so the brand action is leaf, not lime. */}
            <div className="trip-pass-actions">
              <PlanTripButton destination={d.name} className="btn btn-leaf">
                {priceLabel}
              </PlanTripButton>
              <WaButton message={waAsk}>Ask on WhatsApp</WaButton>
            </div>
          </aside>

          <div className="trip-main">
            <section className="trip-block">
              <p className="trip-intro">{d.intro}</p>
              {fdCount > 0 ? (
                <p className="trip-fd-link">
                  Want fixed dates with flights from Mumbai included?{' '}
                  <Link href={`/group-tours/?region=${fdRegion}`}>See our {d.name} group tours</Link>.
                </p>
              ) : null}
            </section>

            {/* The plan. Tiers share one card, a row each; without tiers the
                heading already says "Your plan", so the card carries only the note. */}
            <section className="trip-block">
              <SectionHead
                title={d.tiers.length > 0 ? 'Trip options' : 'Your plan'}
                lead="Every trip is planned for your group. The exact price comes on WhatsApp."
              />
              {d.tiers.length > 0 ? (
                <div className="note trip-tiers">
                  <i className="tape" aria-hidden="true" />
                  <ul>
                    {d.tiers.map((t) => (
                      <li key={t.name}>
                        <h3>{t.name}</h3>
                        <p>{t.note}</p>
                      </li>
                    ))}
                  </ul>
                  {ownNote ? <p className="trip-tiers-note">{ownNote}</p> : null}
                </div>
              ) : (
                <div className="note" style={{ transform: 'rotate(-0.4deg)' }}>
                  <i className="tape" aria-hidden="true" />
                  <p>{planNote}</p>
                </div>
              )}
              {/* The one message this section must land: nothing here is fixed. A
                  stamped paper note with its own headline, not a footnote. */}
              <div className="note trip-custom" style={{ transform: 'rotate(0.35deg)' }}>
                <i className="tape" aria-hidden="true" />
                <span className="stamp">We customize</span>
                <h3>A starting point, not a fixed package.</h3>
                <p style={{ marginTop: '0.5rem' }}>
                  Every {d.name} itinerary here is our standard plan. More days, better hotels, another route, special food.
                  Tell us what to change and we build the trip around your group.
                </p>
              </div>
              <div className="trip-custom-action">
                <PlanTripButton destination={d.name}>Customize My {d.name} Trip</PlanTripButton>
              </div>
            </section>

            {/* Day-wise plan. Its own section, so its heading is an h2 (sized as
                a card title): under "Trip options" it read as a fourth tier. */}
            {d.days ? (
              <section className="trip-block">
                <div className="note">
                  <i className="tape" aria-hidden="true" />
                  <span className="stamp">Standard plan</span>
                  <details className="fold" open>
                    <summary>
                      <h2 className="trip-h3" style={{ fontSize: '1.25rem' }}>
                        {d.daysTitle}
                      </h2>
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
              </section>
            ) : d.daysSummary ? (
              <section className="trip-block">
                <div className="note">
                  <i className="tape" aria-hidden="true" />
                  <h2 className="trip-h3">Your days, in short</h2>
                  <p style={{ marginTop: '0.5rem' }}>{d.daysSummary}</p>
                </div>
              </section>
            ) : null}

            {/* Included and not included */}
            <section className="trip-block grid-2 trip-incl">
              <div className="note" style={{ transform: 'rotate(-0.4deg)' }}>
                <h2 className="trip-h3">What is included</h2>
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
                <h2 className="trip-h3">What is not included</h2>
                <ul className="list-plain" style={{ marginTop: '0.6rem' }}>
                  {d.notIncluded.map((item) => (
                    <li key={item}>
                      <IconMinus />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>

            {/* Things to know */}
            <section className="trip-block">
              <div className="note">
                <i className="tape" aria-hidden="true" />
                <h2 className="hand" style={{ color: 'var(--leaf)', fontWeight: 700, fontSize: '1.15rem' }}>
                  Things to know
                </h2>
                {d.thingsToKnow.map((item) => (
                  <p key={item} style={{ marginTop: '0.6rem' }}>
                    {item}
                  </p>
                ))}
              </div>
            </section>

            {/* Quick answers: the page's facts as questions, for people and for AI search */}
            <section className="trip-block">
              <SectionHead title={`${d.name}: quick answers`} />
              <div className="trip-answers">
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
            </section>

            {/* More pages from this album: the trip lists' two-up grid on phones */}
            <section className="trip-block">
              <SectionHead title="More trips like this" />
              <div className="grid-cards trip-more">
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
              {/* A card is one big link, so a card photo's credit cannot sit
                  inside it. It sits here, under the grid. */}
              {moreCredits.length > 0 ? (
                <div className="trip-more-credits">
                  {moreCredits.map(({ name, credit }) => (
                    <CreditLine key={credit.key} credit={credit} subject={name} />
                  ))}
                  <p className="photo-credit hand">
                    <Link href="/credits/">All photo credits</Link>
                  </p>
                </div>
              ) : null}
            </section>

            {/* Final CTA. It promises only what the price form asks for. */}
            <section className="trip-block">
              <div className="note trip-close">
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
                <p className="trip-close-text">Tell us how many people are going. We send the price and the full plan on WhatsApp.</p>
                {/* The same pair as the opening spread, so the page asks one way. */}
                <div className="trip-close-actions">
                  <PlanTripButton destination={d.name} className="btn btn-leaf">
                    {priceLabel}
                  </PlanTripButton>
                  <WaButton message={waAsk}>Ask on WhatsApp</WaButton>
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    </>
  );
}
