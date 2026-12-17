import type { Metadata } from 'next';
import Link from 'next/link';
import { PhotoPrint, SectionHead, WaButton, IconPhone } from '@/components/ui';
import { GroupTourCard } from '@/components/fd';
import { fdAsOf, fdBasis, groupTours, longDate, monthName, rupees } from '@/lib/fixed-departures';
import { fdGuides, hasIndianMeals, openDates } from '@/lib/fd-guides';
import { pageOpenGraph } from '@/lib/seo';
import { site, siteUrl } from '@/lib/site';

// /group-tours-from-kolhapur/: the answer to "is there a group tour from
// Kolhapur?" (AI answers said none starts there). Every figure comes from the
// ERP sync through lib/fd-guides.ts; every promise is one the site already
// makes elsewhere (the Mumbai flights and the Kolhapur-to-airport travel on
// /group-tours/, receipts in the FAQ, the office and hours in lib/site.ts).

// Literal backslash for the JSON-LD escape, kept out of string literals.
const BACKSLASH = String.fromCharCode(92);

const plural = (n: number, one: string, many = `${one}s`) => (n === 1 ? one : many);
const andList = (items: string[]) =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
const named = (t: { title: string; nights: number }) => `${t.title} (${t.nights} nights)`;

/** The biggest regions first: "15 Europe, 6 Japan, 5 Thailand, 3 Northern Lights and 2 Vietnam". */
const guides = [...fdGuides].sort((a, b) => b.tours.length - a.tours.length);
const total = groupTours.length;
const priced = groupTours.filter((t) => t.fromPrice != null).sort((a, b) => a.fromPrice! - b.fromPrice!);
const cheapest = priced[0] ?? null;
const priciest = priced.length > 1 ? priced[priced.length - 1] : null;
const dates = groupTours.flatMap(openDates).sort();
const firstDate = dates[0] ?? null;
const lastDate = dates[dates.length - 1] ?? null;
const years = andList([...new Set(dates.map((d) => d.slice(0, 4)))]);
const fromMumbai = groupTours.length > 0 && groupTours.every((t) => t.flightsIncluded && t.from === 'Mumbai');
const bases = [...new Set(groupTours.map((t) => fdBasis(t)))];
const basis = bases.length === 1 ? bases[0] : 'twin sharing; each tour says which flights are included';
const regionList = andList(guides.map((g) => `${g.tours.length} ${g.topic}`));
const soonest = [...groupTours]
  .sort((a, b) => (openDates(a)[0] ?? a.firstDate).localeCompare(openDates(b)[0] ?? b.firstDate))
  .slice(0, 4);
const europe = fdGuides.find((g) => g.key === 'europe');

const joinLine = fromMumbai
  ? 'The flights leave from Mumbai, and we can arrange your travel from Kolhapur to the airport.'
  : 'Most fly from Mumbai, each tour says from where or that it is land only, and we can arrange your travel from Kolhapur to the airport.';

const lead = [
  `IRL is a travel company in Kolhapur with ${total} group ${plural(total, 'tour')} on fixed ${years} dates: ${regionList}.`,
  joinLine,
  cheapest ? `Prices start at Rs ${rupees(cheapest.fromPrice!)} per person (${basis}) as on ${fdAsOf}.` : null,
]
  .filter(Boolean)
  .join(' ');

const steps = [
  {
    title: 'Pick a tour and a date',
    text: 'Every tour page lists its dates and prices. Tap a date to send us your request, message us on WhatsApp, or walk into our office on Station Road.',
  },
  {
    title: 'We confirm on WhatsApp',
    text: 'We check the seats and confirm the price on WhatsApp before you pay. You get a written confirmation and a receipt for every payment.',
  },
  {
    title: 'Kolhapur to the airport',
    text: fromMumbai
      ? 'The group flies from Mumbai. We can arrange your travel from Kolhapur to the airport.'
      : 'Most tours fly from Mumbai, and each says where its flights leave from or that it is land only. We can arrange your travel from Kolhapur to the airport.',
  },
  {
    title: 'One person to call',
    text: 'Your tour is booked through our Kolhapur office, with one person to call.',
  },
];

const faqs: { q: string; a: string }[] = [
  {
    q: 'Are there group tours that start from Kolhapur?',
    a: fromMumbai
      ? `The group flights leave from Mumbai, not Kolhapur. IRL is a travel company in Kolhapur: you book with us here, and we can arrange your travel from Kolhapur to the airport to join the group. There ${total === 1 ? 'is' : 'are'} ${total} group ${plural(total, 'tour')} to choose from: ${regionList}.`
      : `The group tours do not start in Kolhapur: most fly from Mumbai, and each tour says where its flights leave from or that it is land only. IRL is a travel company in Kolhapur: you book with us here, and we can arrange your travel from Kolhapur to the airport. There ${total === 1 ? 'is' : 'are'} ${total} group ${plural(total, 'tour')} to choose from: ${regionList}.`,
  },
];
if (europe && europe.cheapest) {
  const tm = europe.tours.filter((t) => t.tourManager).length;
  const indian = europe.tours.filter(hasIndianMeals).length;
  const n = europe.tours.length;
  faqs.push({
    q: 'Is there a Europe group tour from Kolhapur with a tour manager?',
    a: [
      tm
        ? `Yes. IRL has ${n} Europe group ${plural(n, 'tour')} in ${europe.years}, and a tour manager travels with the group on ${tm === n ? (n === 1 ? 'it' : `all ${n}`) : `${tm} of them`}.`
        : `IRL has ${n} Europe group ${plural(n, 'tour')} in ${europe.years}.`,
      europe.from === 'Mumbai'
        ? 'They fly from Mumbai, and we can arrange your travel from Kolhapur to the airport.'
        : null,
      `Prices start at Rs ${rupees(europe.cheapest.fromPrice!)} per person (${europe.basis}) as on ${fdAsOf}.`,
      indian ? `${indian === n ? `All ${n}` : `${indian} of the ${n}`} include Indian meals.` : null,
    ]
      .filter(Boolean)
      .join(' '),
  });
}
if (cheapest) {
  faqs.push({
    q: 'How much does a group tour from Kolhapur cost?',
    a: [
      priciest
        ? `Starting prices run from Rs ${rupees(cheapest.fromPrice!)} per person for ${named(cheapest)} to Rs ${rupees(priciest.fromPrice!)} for ${named(priciest)}, on ${basis}, as on ${fdAsOf}.`
        : `The tour starts at Rs ${rupees(cheapest.fromPrice!)} per person, on ${basis}, as on ${fdAsOf}.`,
      `By region: ${andList(
        [...fdGuides]
          .filter((g) => g.cheapest)
          .sort((a, b) => a.cheapest!.fromPrice! - b.cheapest!.fromPrice!)
          .map((g) => `${g.topic} from Rs ${rupees(g.cheapest!.fromPrice!)}`),
      )}.`,
      'GST and TCS are extra as applicable.',
    ].join(' '),
  });
}
if (firstDate && lastDate) {
  faqs.push({
    q: 'When do the group tours leave?',
    a: `Open departures run from ${longDate(firstDate)} to ${longDate(lastDate)}. ${andList(
      guides.map((g) => {
        const [a, b] = [monthName(g.firstDate.slice(0, 7)), monthName(g.lastDate.slice(0, 7))];
        return `${g.topic} ${a === b ? `in ${a}` : `from ${a} to ${b}`}`;
      }),
    )}.`,
  });
}
faqs.push(
  {
    q: "Where is IRL's office in Kolhapur?",
    a: `${site.address}. Open ${site.timings}. Walk-ins welcome, no appointment needed. Call or WhatsApp +91 ${site.phoneDisplay}.`,
  },
  {
    q: 'Can I book without coming to the office?',
    a: 'Yes. Tap a date on any tour page to send your request, or message us on WhatsApp. We confirm the seat and the price on WhatsApp before you pay.',
  },
);

const title = `Group Tours from Kolhapur: ${andList([...guides.slice(0, 3).map((g) => g.topic), 'More'])} | IRL`;
// Under the ~160 characters Google shows; the full region list is in the page.
const description = `${total} group ${plural(total, 'tour')} you can book in Kolhapur: ${andList([
  ...guides.slice(0, 3).map((g) => g.topic),
  'more',
])} on fixed ${years} dates${cheapest ? `, from Rs ${rupees(cheapest.fromPrice!)} per person` : ''}.${
  fromMumbai ? ' Flights from Mumbai.' : ''
}`;

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  openGraph: pageOpenGraph('/group-tours-from-kolhapur/', { title, description }),
};

const factLabel = { color: 'var(--lime)', fontWeight: 700, fontSize: '0.8rem' } as const;

export default function GroupToursFromKolhapurPage() {
  const url = `${siteUrl}/group-tours-from-kolhapur/`;
  const photo = guides[0]?.cheapest?.photo ?? guides[0]?.tours.find((t) => t.photo)?.photo ?? null;
  const photoTour = guides[0]?.cheapest?.photo ? guides[0].cheapest : guides[0]?.tours.find((t) => t.photo);
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'ItemList',
        name: 'Group tours you can book from Kolhapur',
        url,
        itemListElement: guides.map((g, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: g.heading,
          url: `${siteUrl}/group-tours/${g.key}/`,
        })),
      },
      {
        '@type': 'FAQPage',
        mainEntity: faqs.map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a },
        })),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${siteUrl}/` },
          { '@type': 'ListItem', position: 2, name: 'Group Tours', item: `${siteUrl}/group-tours/` },
          { '@type': 'ListItem', position: 3, name: 'From Kolhapur', item: url },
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

      {/* The answer first: how many tours, from where, and from what price. */}
      <section className="section fd-hero">
        <div className="container grid-2 fd-hero-grid">
          <div>
            <nav className="hand fd-kicker" aria-label="Breadcrumb">
              <Link href="/group-tours/">Group tours</Link>
              <span className="fd-kicker-step">
                <span aria-hidden="true">/</span>
                <span aria-current="page">From Kolhapur</span>
              </span>
            </nav>
            <h1 className="fd-h1">Group tours from Kolhapur</h1>
            <p className="fd-list-lead">{lead}</p>
            {cheapest ? (
              <p className="stub stub-fare fd-guide-fare">
                <span className="stub-label">From</span>
                <span className="fare-amount">
                  <span className="fare-cur">Rs</span>
                  <span className="fare-num">{rupees(cheapest.fromPrice!)}</span>
                  <span className="fare-unit">per person</span>
                </span>
                <span className="fare-basis">On {basis}</span>
                <span className="fare-stamp">As on {fdAsOf}</span>
              </p>
            ) : null}
            <div className="fd-hero-cta">
              <a className="btn btn-primary" href="#tours">
                See the Tours
              </a>
              <WaButton message="Hi IRL, I want to join a group tour from Kolhapur.">Ask on WhatsApp</WaButton>
            </div>
          </div>
          {photo && photoTour ? (
            <PhotoPrint
              src={photo}
              alt={`A scene from the ${photoTour.title} tour`}
              caption={photoTour.title}
              ratio="4 / 3"
              priority
              sizes="(max-width: 640px) 100vw, 50vw"
            />
          ) : null}
        </div>
      </section>

      <section className="section fd-guide-sec">
        <div className="container">
          <SectionHead title="How joining from Kolhapur works" />
          <ol className="grid-2 kop-steps">
            {steps.map((s, i) => (
              <li key={s.title} className="stub" style={{ transform: `rotate(${[-0.6, 0.7, -0.4, 0.5][i % 4]}deg)` }}>
                <span className="stub-label">Step {i + 1}</span>
                <strong className="kop-step-title">{s.title}</strong>
                <span className="kop-step-text">{s.text}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section fd-guide-sec" id="tours">
        <div className="container">
          <SectionHead
            title="Group tours you can book from Kolhapur"
            lead={`Prices are per person on ${basis}, as on ${fdAsOf}. Tap a region to compare its tours side by side.`}
          />
          <div className="note fd-cmp-note">
            <table className="fd-cmp">
              <caption className="sr-only">
                Group tours by region: tours, departures, tour manager and starting price
              </caption>
              <thead>
                <tr>
                  <th scope="col">Region</th>
                  <th scope="col">Tours</th>
                  <th scope="col">Departures</th>
                  <th scope="col">Tour manager</th>
                  <th scope="col">From, per person</th>
                </tr>
              </thead>
              <tbody>
                {guides.map((g) => {
                  const tm = g.tours.filter((t) => t.tourManager).length;
                  const n = g.tours.length;
                  const [a, b] = [monthName(g.firstDate.slice(0, 7)), monthName(g.lastDate.slice(0, 7))];
                  return (
                    <tr key={g.key}>
                      <th scope="row" data-label="Region">
                        <Link href={`/group-tours/${g.key}/`}>{g.heading}</Link>
                      </th>
                      <td data-label="Tours">
                        {n} {plural(n, 'tour')}
                      </td>
                      <td data-label="Departures">{a === b ? a : `${a} to ${b}`}</td>
                      <td data-label="Tour manager">
                        {tm === n ? (n === 1 ? 'Yes' : 'On every tour') : tm ? `On ${tm} of ${n}` : 'Not listed'}
                      </td>
                      <td data-label="From" className="fd-cmp-num">
                        {g.cheapest ? `Rs ${rupees(g.cheapest.fromPrice!)}` : 'On request'}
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

          <h2 className="hand fd-region" style={{ marginTop: '2.5rem' }}>
            Leaving soonest
          </h2>
          <div className="grid-cards fd-grid">
            {soonest.map((t) => (
              <GroupTourCard key={t.slug} tour={t} />
            ))}
          </div>
          <p className="fd-region-guide" style={{ marginTop: '1.5rem' }}>
            <Link href="/group-tours/">
              See all {total} group {plural(total, 'tour')}
            </Link>
          </p>
        </div>
      </section>

      <section className="section fd-guide-sec">
        <div className="container">
          <SectionHead title="Questions people ask" />
          <div className="note fd-faq-note">
            <i className="tape" aria-hidden="true" />
            {faqs.map((f) => (
              <div key={f.q} className="fd-faq">
                <h3>{f.q}</h3>
                <p>{f.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section fd-guide-sec">
        <div className="container grid-2" style={{ alignItems: 'center' }}>
          <div>
            <SectionHead title="Our office in Kolhapur" />
            <dl className="kop-facts">
              <div>
                <dt className="hand" style={factLabel}>
                  Address
                </dt>
                <dd>{site.address}</dd>
              </div>
              <div>
                <dt className="hand" style={factLabel}>
                  Timings
                </dt>
                <dd>{site.timings}</dd>
              </div>
              <div>
                <dt className="hand" style={factLabel}>
                  Phone and WhatsApp
                </dt>
                <dd>
                  <a className="kop-phone" href={site.phoneLink}>
                    <IconPhone /> +91 {site.phoneDisplay}
                  </a>
                </dd>
              </div>
            </dl>
            <p style={{ marginTop: '1rem', color: 'var(--cloud)' }}>{site.landmarkLine}</p>
          </div>
          <div className="print">
            <i className="corner tl" aria-hidden="true" />
            <i className="corner tr" aria-hidden="true" />
            <i className="corner bl" aria-hidden="true" />
            <i className="corner br" aria-hidden="true" />
            <div className="frame">
              <iframe
                src={site.google.embed}
                title="In Real Life on Google Maps"
                style={{ border: 0, display: 'block', width: '100%', height: 340 }}
                loading="lazy"
              />
            </div>
            <p className="caption">Our office in Kolhapur. Walk in any day.</p>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div
            className="note"
            style={{ maxWidth: '44rem', marginInline: 'auto', textAlign: 'center', padding: '2.5rem 2rem' }}
          >
            <i className="tape" aria-hidden="true" />
            <h2>Not sure which tour fits?</h2>
            <p style={{ margin: '0.75rem auto 1.5rem' }}>
              Tell us who is travelling and roughly when. We check the dates and seats and reply on WhatsApp.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.9rem', justifyContent: 'center' }}>
              <WaButton message="Hi IRL, I want to join a group tour from Kolhapur.">Ask on WhatsApp</WaButton>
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
