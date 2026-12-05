import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PhotoPrint, PlanTripButton, SectionHead, WaButton, IconCheck, IconMinus, IconChevron } from '@/components/ui';
import { GroupTourCard } from '@/components/fd';
import {
  byMonth,
  fdAsOf,
  fdBasis,
  getGroupTour,
  groupTours,
  longDate,
  monthName,
  routeLine,
  rupees,
  seasonLabel,
  shortDate,
  type FdPlan,
  type FdTour,
} from '@/lib/fixed-departures';
import { siteUrl, site } from '@/lib/site';

// Literal backslash for the JSON-LD escape, kept out of string literals.
const BACKSLASH = String.fromCharCode(92);

// Only live tours get a page. A draft (no markup in the ERP yet) is in the
// data but is never built, so its URL does not exist until it is published.
export function generateStaticParams() {
  return groupTours.map((t) => ({ slug: t.slug }));
}

export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const t = getGroupTour(slug);
  if (!t) return {};
  const title = `${t.title} Group Tour | ${t.nights}N ${t.days}D from ${t.from} | IRL`;
  const description = `${t.title}: ${routeLine(t)}. Fixed departures ${seasonLabel(t)}${
    t.flightsIncluded ? `, flights from ${t.from} included` : ''
  }. Booked from Kolhapur with IRL.`;
  return {
    title: { absolute: title },
    description,
    openGraph: { title, description, images: t.photo ? [t.photo] : undefined },
  };
}

/**
 * The form opens with this tour chosen, and with the date, plan and price when
 * a date was tapped. components/visit.tsx reads these same parameters to fill
 * the price sheet, so keep the names in step with it.
 */
function enquiryHref(t: FdTour, date?: string, plan?: string, price?: number) {
  const q = new URLSearchParams({ destination: t.title, nights: String(t.nights) });
  if (date) q.set('date', date);
  if (plan) q.set('plan', plan);
  if (price != null) q.set('price', String(price));
  return `/plan-my-trip/?${q.toString()}`;
}

function Dates({ tour, plan, open }: { tour: FdTour; plan: FdPlan; open: boolean }) {
  const months = byMonth(plan.departures);
  return (
    <details className="fold fd-fold" open={open}>
      <summary>
        <IconChevron />
        <span className="fd-fold-title">Dates{plan.fromPrice != null ? ' and prices' : ''}</span>
      </summary>
      <div className="fd-months">
        {months.map((m) => (
          <div key={m.month}>
            <p className="fd-month hand">{monthName(m.month)}</p>
            <ul className="fd-dates">
              {m.deps.map((d) =>
                d.soldOut ? (
                  <li key={d.date} className="fd-date is-out">
                    <span className="fd-day">{shortDate(d.date)}</span>
                    <span className="fd-amt">Sold out</span>
                  </li>
                ) : (
                  <li key={d.date}>
                    <Link className="fd-date" href={enquiryHref(tour, d.date, plan.name || undefined, d.price)}>
                      <span className="fd-day">{shortDate(d.date)}</span>
                      <span className="fd-amt">{d.price != null ? `Rs ${rupees(d.price)}` : 'Ask price'}</span>
                    </Link>
                  </li>
                ),
              )}
            </ul>
          </div>
        ))}
      </div>
    </details>
  );
}

function Hotels({ plan }: { plan: FdPlan }) {
  if (!plan.hotels.length) return null;
  return (
    <ul className="fd-hotels">
      {plan.hotels.map((h) => (
        <li key={`${h.city}-${h.hotel}`}>
          <span className="fd-nights hand">
            {h.nights}N {h.city}
          </span>
          <span>
            {h.hotel}
            {h.room ? `, ${h.room}` : ''}
            {h.meals.length ? <span className="fd-meal">{h.meals.join(', ')}</span> : null}
          </span>
        </li>
      ))}
    </ul>
  );
}

function Inclusions({ plan }: { plan: FdPlan }) {
  const groups = plan.includedGroups.length ? plan.includedGroups : [{ title: null, items: plan.included }];
  return (
    <>
      {groups.map((g) => (
        <div key={g.title ?? 'all'}>
          {g.title ? <p className="fd-month hand">{g.title}</p> : null}
          <ul className="list-plain" style={{ marginTop: '0.4rem' }}>
            {g.items.map((item) => (
              <li key={item}>
                <IconCheck />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}

export default async function GroupTourPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const t = getGroupTour(slug);
  if (!t) notFound();

  const multi = t.plans.length > 1;
  const main = t.plans.find((p) => p.itinerary.length) ?? t.plans[0];
  const priced = t.fromPrice != null;
  const basis = fdBasis(t);
  const more = groupTours.filter((x) => x.slug !== t.slug).sort((a, b) => Number(b.region === t.region) - Number(a.region === t.region)).slice(0, 3);
  const pageUrl = `${siteUrl}/group-tours/${t.slug}/`;
  const allPrices = t.plans.flatMap((p) => p.departures.map((d) => d.price)).filter((p): p is number => p != null);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Product',
        name: `${t.title} Group Tour (${t.nights}N ${t.days}D)`,
        description: `${routeLine(t)}. Fixed departures ${seasonLabel(t)}. ${
          priced ? `From Rs ${rupees(t.fromPrice!)} per person, ${basis}.` : 'Price on request.'
        }`,
        ...(t.photo ? { image: `${siteUrl}${t.photo}` } : {}),
        url: pageUrl,
        brand: { '@type': 'Brand', name: site.fullName },
        ...(priced
          ? {
              offers: {
                '@type': 'AggregateOffer',
                lowPrice: Math.min(...allPrices),
                highPrice: Math.max(...allPrices),
                priceCurrency: 'INR',
                offerCount: allPrices.length,
                availability: 'https://schema.org/InStock',
                url: pageUrl,
              },
            }
          : {}),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${siteUrl}/` },
          { '@type': 'ListItem', position: 2, name: 'Group Tours', item: `${siteUrl}/group-tours/` },
          { '@type': 'ListItem', position: 3, name: t.title, item: pageUrl },
        ],
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, BACKSLASH + 'u003c') }}
      />

      <section className="section" style={{ paddingTop: 'clamp(2.5rem, 6vw, 4.5rem)' }}>
        <div className="container grid-2" style={{ alignItems: 'center', gap: '3rem' }}>
          <div>
            <p className="hand fd-kicker">
              <Link href="/group-tours/">Group tours</Link> / {t.regionLabel}
            </p>
            <h1 data-enquiry-destination={t.title} data-enquiry-nights={t.nights} data-enquiry-kind="group">
              {t.title}
            </h1>
            <p style={{ marginTop: '1rem', color: 'var(--cream-soft)', fontSize: '1.15rem' }}>{routeLine(t)}</p>
            <span className="sr-only">This trip includes:</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', marginTop: '1.5rem' }}>
              {t.features.map((f) => (
                <span key={f} className="tag">
                  {f}
                </span>
              ))}
            </div>
          </div>
          {t.photo ? (
            <PhotoPrint
              src={t.photo}
              alt={`A scene from the ${t.title} tour`}
              caption={t.route.map((r) => r.city).join(', ')}
              ratio="4 / 3"
              priority
              sizes="(max-width: 640px) 100vw, 50vw"
            />
          ) : null}
        </div>
      </section>

      <section className="section" style={{ paddingTop: '2.5rem' }}>
        <div className="container">
          <div className="grid-3" style={{ gap: '1rem' }}>
            <p className="stub" style={{ transform: 'rotate(-0.6deg)', margin: 0 }}>
              <span className="stub-label">Departures</span>
              {seasonLabel(t)}
              <br />
              {t.flightsIncluded
                ? `Flights from ${t.from} included${t.airline ? `, ${t.airline}` : ''}`
                : `Starts at ${t.route[0]?.city}. Flights not included`}
            </p>
            <p className="stub" style={{ transform: 'rotate(0.8deg)', margin: 0 }}>
              <span className="stub-label">Trip</span>
              {t.nights} Nights {t.days} Days
              {t.group ? (
                <>
                  <br />
                  {t.group}
                </>
              ) : null}
              {t.tourManager ? (
                <>
                  <br />
                  Tour manager travels with the group
                </>
              ) : null}
            </p>
            <p className="stub stub-fare" style={{ transform: 'rotate(-0.4deg)', margin: 0 }}>
              <span className="stub-label">{priced ? 'From' : 'Price'}</span>
              {priced ? (
                <>
                  <span className="fare-amount">
                    <span className="fare-cur">Rs</span>
                    <span className="fare-num">{rupees(t.fromPrice!)}</span>
                    <span className="fare-unit">per person</span>
                  </span>
                  <span className="fare-basis">On {basis}</span>
                  <span className="fare-stamp">As on {fdAsOf}</span>
                </>
              ) : (
                <>
                  <span className="fare-basis">Depends on your date and group. Ask us and we send it on WhatsApp.</span>
                </>
              )}
            </p>
          </div>
          {t.description ? <p style={{ marginTop: '1.75rem', fontSize: '1.1rem' }}>{t.description}</p> : null}
          {t.highlights.length ? (
            <ul className="list-plain fd-highlights">
              {t.highlights.map((h) => (
                <li key={h}>
                  <IconCheck color="var(--marigold)" />
                  <span>{h}</span>
                </li>
              ))}
            </ul>
          ) : null}
          <div style={{ marginTop: '1.75rem', display: 'flex', flexWrap: 'wrap', gap: '0.9rem' }}>
            <Link className="btn btn-primary" href={enquiryHref(t)}>
              {priced ? 'Book My Seat' : 'Request Pricing'}
            </Link>
            <WaButton message={`Hi IRL, I want to know more about the ${t.title} group tour.`}>Ask on WhatsApp</WaButton>
          </div>
        </div>
      </section>

      {/* Plans, dates and prices */}
      <section className="section" id="dates">
        <div className="container">
          <SectionHead
            title={multi ? 'Pick your plan and date' : 'Pick your date'}
            lead={
              priced
                ? `Tap a date to send us your request. Prices are per person on ${basis}, as on ${fdAsOf}.`
                : 'Tap a date to send us your request. We reply with the price for that date.'
            }
          />
          <div className={multi ? 'grid-2 fd-plans' : 'fd-plans'}>
            {t.plans.map((p, i) => (
              <div key={p.name || 'plan'} className="note fd-plan">
                <i className="tape" aria-hidden="true" />
                {multi ? (
                  <div className="fd-plan-head">
                    <h3>{p.name}</h3>
                    {p.fromPrice != null ? <p className="fd-plan-from hand">From Rs {rupees(p.fromPrice)}</p> : null}
                  </div>
                ) : null}
                <Hotels plan={p} />
                {multi && p.sights.length ? (
                  <ul className="list-plain fd-sights">
                    {p.sights.map((s) => (
                      <li key={s.name} className={s.included ? undefined : 'is-off'}>
                        {s.included ? <IconCheck /> : <IconMinus />}
                        <span>
                          {s.name}
                          {s.included ? '' : ' (not in this plan)'}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}
                <Dates tour={t} plan={p} open={!multi || i === 0} />
                {multi ? (
                  <details className="fold fd-fold">
                    <summary>
                      <IconChevron />
                      <span className="fd-fold-title">What is included</span>
                    </summary>
                    <Inclusions plan={p} />
                    <p className="fd-month hand">Not included</p>
                    <ul className="list-plain" style={{ marginTop: '0.4rem' }}>
                      {p.excluded.map((item) => (
                        <li key={item}>
                          <IconMinus />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </details>
                ) : null}
              </div>
            ))}
          </div>
          {priced ? (
            <p className="fare-footnote">
              Prices and seats change often. We confirm both on WhatsApp before you pay. GST and TCS are extra as
              applicable. Child and single traveller prices on request.
            </p>
          ) : null}
        </div>
      </section>

      {/* Day-wise plan */}
      {main.itinerary.length ? (
        <section className="section">
          <div className="container">
            <div className="note" style={{ maxWidth: '56rem' }}>
              <i className="tape" aria-hidden="true" />
              <span className="stamp">Fixed plan</span>
              <details className="fold" open>
                <summary>
                  <h3 style={{ fontSize: '1.25rem' }}>Your {t.days} days</h3>
                  <IconChevron />
                </summary>
                <ol className="fd-days">
                  {main.itinerary.map((d) => (
                    <li key={d.day}>
                      <p className="fd-day-head">
                        <span className="d hand">{d.day}</span>
                        <strong>{d.title}</strong>
                      </p>
                      {d.paragraphs.map((para) => (
                        <p key={para}>{para}</p>
                      ))}
                      {d.meals ? <p className="fd-meals hand">Meals: {d.meals}</p> : null}
                    </li>
                  ))}
                </ol>
              </details>
            </div>
          </div>
        </section>
      ) : null}

      {/* Flights */}
      {main.flights.length || main.flightNote.length ? (
        <section className="section">
          <div className="container">
            <div className="note" style={{ maxWidth: '56rem' }}>
              <i className="tape" aria-hidden="true" />
              <h3>Flights</h3>
              {main.flightNote.map((line) => (
                <p key={line} style={{ marginTop: '0.5rem' }}>
                  {line}
                </p>
              ))}
              {main.flights.map((leg) => (
                <div key={leg.label} style={{ marginTop: '0.9rem' }}>
                  <p className="fd-month hand">{leg.label}</p>
                  <ul className="fd-hotels">
                    {leg.segments.map((s) => (
                      <li key={s.route + s.flightNo}>
                        <span className="fd-nights hand">{s.flightNo ?? 'Flight'}</span>
                        <span>
                          {s.route}
                          {s.times ? <span className="fd-meal">{s.times}</span> : null}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {leg.layovers.map((l) => (
                    <p key={l} className="fd-meal">
                      Stop: {l}
                    </p>
                  ))}
                </div>
              ))}
              <p className="fd-meal" style={{ marginTop: '0.9rem' }}>
                Flight numbers and timings are the airline&rsquo;s and can change. We confirm them with your booking.
              </p>
            </div>
          </div>
        </section>
      ) : null}

      {/* Included and not included (single-plan tours; plans carry their own) */}
      {!multi ? (
        <section className="section">
          <div className="container grid-2">
            <div className="note" style={{ transform: 'rotate(-0.4deg)' }}>
              <h3>What is included</h3>
              <Inclusions plan={main} />
            </div>
            <div className="note" style={{ transform: 'rotate(0.5deg)' }}>
              <h3>What is not included</h3>
              <ul className="list-plain" style={{ marginTop: '0.6rem' }}>
                {main.excluded.map((item) => (
                  <li key={item}>
                    <IconMinus />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      ) : null}

      {/* Payment and cancellation */}
      <section className="section">
        <div className="container">
          <div className="note" style={{ maxWidth: '56rem' }}>
            <i className="tape" aria-hidden="true" />
            <h3 className="hand" style={{ color: 'var(--kumkum-deep)', fontWeight: 700, fontSize: '1.15rem' }}>
              Payment and cancellation
            </h3>
            {main.policy.length ? (
              main.policy.map((g) => (
                <div key={g.title ?? 'policy'} style={{ marginTop: '0.8rem' }}>
                  {g.title ? <p style={{ fontWeight: 700 }}>{g.title}</p> : null}
                  <ul className="fd-bullets">
                    {g.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              ))
            ) : (
              <p style={{ marginTop: '0.6rem' }}>
                Group tours have fixed payment dates and cancellation charges. We send you the full terms in writing
                with your quote, before you pay anything.
              </p>
            )}
            <p style={{ marginTop: '0.8rem' }}>
              These dates are set by the airline and hotels for the whole group, so they are stricter than on a private
              trip. Please read them before you book.
            </p>
          </div>
        </div>
      </section>

      {more.length ? (
        <section className="section">
          <div className="container">
            <SectionHead title="More group tours" />
            <div className="grid-3">
              {more.map((m) => (
                <GroupTourCard key={m.slug} tour={m} />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <section className="section">
        <div className="container">
          <div className="note" style={{ maxWidth: '44rem', marginInline: 'auto', textAlign: 'center', padding: '2.5rem 2rem' }}>
            <i className="tape" aria-hidden="true" />
            <h2>{priced ? 'Seats are limited on every date.' : 'Want the price for your date?'}</h2>
            <p style={{ margin: '0.75rem auto 1.5rem' }}>
              Tell us your date and how many people. We check the seats and reply on WhatsApp
              {t.firstDate ? `. Next departure: ${longDate(t.firstDate)}.` : '.'}
            </p>
            <Link className="btn btn-primary" href={enquiryHref(t)}>
              {priced ? 'Book My Seat' : 'Request Pricing'}
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
