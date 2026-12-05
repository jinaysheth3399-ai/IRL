import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PhotoPrint, SectionHead, WaButton, IconCheck, IconMinus, IconChevron } from '@/components/ui';
import { GroupTourCard } from '@/components/fd';
import { PlanSwitch } from '@/components/fd-plans';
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
  const title = `${t.title} Group Tour | ${t.nights} Nights from ${t.from} | IRL`;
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
  // The label carries the nights: two tours can share a name (Phuket & Krabi, 4 and 5 nights).
  const q = new URLSearchParams({ destination: t.label, nights: String(t.nights) });
  if (date) q.set('date', date);
  if (plan) q.set('plan', plan);
  if (price != null) q.set('price', String(price));
  return `/plan-my-trip/?${q.toString()}`;
}

/** "Saver, Popular and Premium" */
function andList(items: string[]): string {
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/** "Phi Phi Island Tour with Lunch (shared coach) (national park fee extra)" becomes "Phi Phi Island Tour with Lunch". */
function plainSight(name: string): string {
  return name.replace(/\s*\([^)]*\)/g, '').trim() || name;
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

/**
 * One plan. On a multi-plan tour it leads with what the plan includes, says in
 * one line which sights it leaves out, then gives its dates; on a single-plan
 * tour it is the hotels and the dates, as the inclusions have their own notes.
 */
function PlanCard({ tour, plan, multi }: { tour: FdTour; plan: FdPlan; multi: boolean }) {
  const name = plan.name || 'This plan';
  const off = plan.sights.filter((s) => !s.included).map((s) => plainSight(s.name));
  return (
    <div className="note fd-plan">
      {/* Under the plan switcher the chosen option is the card's handle; tape there would sit between them. */}
      {multi ? null : <i className="tape" aria-hidden="true" />}
      {multi ? (
        <div className="fd-plan-head">
          <h3>{name} plan</h3>
          {plan.fromPrice != null ? (
            <p className="fd-plan-from hand">From Rs {rupees(plan.fromPrice)} per person</p>
          ) : null}
        </div>
      ) : null}
      {multi ? (
        <div className="fd-plan-body">
          <div className="fd-plan-what">
            <p className="fd-month hand">What is included</p>
            <Hotels plan={plan} />
            <Inclusions plan={plan} />
            {off.length ? (
              <p className="fd-plan-off">
                <IconMinus />
                <span>
                  <strong>Not in {name}:</strong> {off.join(', ')}
                </span>
              </p>
            ) : null}
            {plan.excluded.length ? (
              <details className="fold fd-fold">
                <summary>
                  <IconChevron />
                  <span className="fd-fold-title">Not included</span>
                </summary>
                <ul className="list-plain" style={{ marginTop: '0.4rem' }}>
                  {plan.excluded.map((item) => (
                    <li key={item}>
                      <IconMinus />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
          </div>
          <Dates tour={tour} plan={plan} open />
        </div>
      ) : (
        <>
          <Hotels plan={plan} />
          <Dates tour={tour} plan={plan} open />
        </>
      )}
    </div>
  );
}

export default async function GroupTourPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const t = getGroupTour(slug);
  if (!t) notFound();

  // Plans arrive cheapest first (lib/fixed-departures.ts), so the first plan
  // shown carries the same "from" price as the hero.
  const multi = t.plans.length > 1;
  const main = t.plans.find((p) => p.itinerary.length) ?? t.plans[0];
  const withDays = t.plans.filter((p) => p.itinerary.length).map((p) => p.name).filter(Boolean);
  const dayNote = multi && withDays.length < t.plans.length ? `Day plan for the ${andList(withDays)} plan${withDays.length > 1 ? 's' : ''}.` : null;
  const priced = t.fromPrice != null;
  const basis = fdBasis(t);
  const more = groupTours.filter((x) => x.slug !== t.slug).sort((a, b) => Number(b.region === t.region) - Number(a.region === t.region)).slice(0, 3);
  const pageUrl = `${siteUrl}/group-tours/${t.slug}/`;
  const allPrices = t.plans.flatMap((p) => p.departures.map((d) => d.price)).filter((p): p is number => p != null);
  // Long names would run four lines on a phone at the full display size.
  const h1Size = t.theme.length > 30 ? ' is-longer' : t.theme.length > 18 ? ' is-long' : '';

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Product',
        name: `${t.title} Group Tour, ${t.nights} Nights`,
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

      {/* First screen: name, price with its basis, next date, and the button. */}
      <section className="section fd-hero">
        <div className="container grid-2 fd-hero-grid">
          <div>
            <nav className="hand fd-kicker" aria-label="Breadcrumb">
              <Link href="/group-tours/">Group tours</Link>
              <span aria-hidden="true">/</span>
              <Link href={`/group-tours/?region=${t.region}`}>{t.regionLabel}</Link>
            </nav>
            <h1
              className={`fd-h1${h1Size}`}
              data-enquiry-destination={t.label}
              data-enquiry-nights={t.nights}
              data-enquiry-kind="group"
            >
              {/* "Place: theme". The place sits on its own line; the colon stays in
                  the text so the heading reads as one name aloud and in search. */}
              <span className="fd-h1-place">
                {t.place}
                <span className="sr-only">:</span>
              </span>{' '}
              <span className="fd-h1-theme">{t.theme}</span>
            </h1>
            <p className="fd-nights-tag hand">
              {t.nights} Nights <span aria-hidden="true">·</span> {t.days} Days
            </p>
            <p className="fd-hero-route">{routeLine(t)}</p>
            <p className="stub stub-fare fd-hero-fare">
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
                <span className="fare-basis">Depends on your date and group. Ask us and we send it on WhatsApp.</span>
              )}
            </p>
            {t.firstDate ? (
              <p className="fd-next hand">
                Next departure <strong>{longDate(t.firstDate)}</strong>
              </p>
            ) : null}
            <div className="fd-hero-cta">
              <Link className="btn btn-primary" href={enquiryHref(t)}>
                {priced ? 'Book My Seat' : 'Request Pricing'}
              </Link>
              <a className="btn btn-ghost" href="#dates">
                See All Dates
              </a>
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

      <section className="section fd-facts-sec">
        <div className="container">
          {t.features.length ? (
            <>
              <span className="sr-only">This trip includes:</span>
              <div className="fd-features">
                {t.features.map((f) => (
                  <span key={f} className="tag">
                    {f}
                  </span>
                ))}
              </div>
            </>
          ) : null}
          <div className="grid-2 fd-facts">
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
            <WaButton message={`Hi IRL, I want to know more about the ${t.label} group tour.`}>Ask on WhatsApp</WaButton>
          </div>
        </div>
      </section>

      {/* Plans, dates and prices */}
      <section className="section fd-dates-sec" id="dates">
        <div className="container">
          <SectionHead
            title={multi ? 'Pick your plan and date' : 'Pick your date'}
            lead={
              priced
                ? `${multi ? 'Pick a plan, then tap' : 'Tap'} a date to send us your request. Prices are per person on ${basis}, as on ${fdAsOf}.`
                : `${multi ? 'Pick a plan, then tap' : 'Tap'} a date to send us your request. We reply with the price for that date.`
            }
          />
          {multi ? (
            <PlanSwitch
              plans={t.plans.map((p) => ({
                name: p.name,
                from: p.fromPrice != null ? `From Rs ${rupees(p.fromPrice)}` : 'Price on request',
              }))}
            >
              {t.plans.map((p) => (
                <PlanCard key={p.name} tour={t} plan={p} multi />
              ))}
            </PlanSwitch>
          ) : (
            <div className="fd-plans">
              <PlanCard tour={t} plan={t.plans[0]} multi={false} />
            </div>
          )}
          {priced ? (
            <p className="fare-footnote">
              Prices and seats change often. We confirm both on WhatsApp before you pay. GST and TCS are extra as
              applicable. Child and single traveller prices on request.
            </p>
          ) : null}
        </div>
      </section>

      {/* Day-wise plan: every day title in view, one day open at a time by
          default. Native details, so it opens and closes without script. */}
      {main.itinerary.length ? (
        <section className="section">
          <div className="container">
            <div className="note fd-itin">
              <i className="tape" aria-hidden="true" />
              <span className="stamp">Fixed plan</span>
              <h3 className="fd-itin-title">Your {t.days} days</h3>
              {dayNote ? <p className="fd-itin-note">{dayNote}</p> : null}
              <ol className="fd-days">
                {main.itinerary.map((d, i) => (
                  <li key={d.day}>
                    <details className="fold fd-dayfold" open={i === 0}>
                      <summary>
                        <span className="fd-day-head">
                          <span className="d hand">{d.day}</span>
                          <span className="fd-day-title">{d.title}</span>
                        </span>
                        <IconChevron />
                      </summary>
                      <div className="fd-day-body">
                        {d.paragraphs.map((para) => (
                          <p key={para}>{para}</p>
                        ))}
                        {d.meals ? <p className="fd-meals hand">Meals: {d.meals}</p> : null}
                      </div>
                    </details>
                  </li>
                ))}
              </ol>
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
            <div className="fd-more">
              {more.map((m) => (
                <GroupTourCard key={m.slug} tour={m} compact />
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
            {/* On paper the primary button is leaf, not lime (DESIGN.md, Leaf Translation Rule). */}
            <Link className="btn btn-leaf" href={enquiryHref(t)}>
              {priced ? 'Book My Seat' : 'Request Pricing'}
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
