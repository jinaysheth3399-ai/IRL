import type { Metadata } from 'next';
import Link from 'next/link';
import { pageOpenGraph } from '@/lib/seo';
import { PhotoPrint, SectionHead, TripCard, PlanTripButton, IconCheck, PhotoCreditLine, photoSrcSet } from '@/components/ui';
import { indiaTrips, worldTrips } from '@/lib/destinations';
import { trustStrip, howItWorksShort, seasons, whyTrust, guestReviews } from '@/lib/content';
import { site } from '@/lib/site';
import { fare, PRICES_VALID_UNTIL_LABEL } from '@/lib/price';
import { SeasonNow } from '@/components/season-now';
import { GroupTourCard } from '@/components/fd';
import { RatingStamp } from '@/components/rating';
import { groupTours } from '@/lib/fixed-departures';

// The home page keeps the layout's title and description; og:title and
// og:description fill in from them.
export const metadata: Metadata = {
  openGraph: pageOpenGraph('/'),
};

// Four of each list on the home page, in the data's own order (no ranking is
// implied); the full lists are one tap away.
const HOME_TRIPS_PER_LIST = 4;
const homeIndia = indiaTrips.slice(0, HOME_TRIPS_PER_LIST);
const homeWorld = worldTrips.slice(0, HOME_TRIPS_PER_LIST);

export default function HomePage() {
  return (
    <>
      {/* Hero: the night departure */}
      <section className="hero">
        <div className="hero-photo" aria-hidden="true">
          {/* The largest thing on the first screen: fetched first, at the size the screen needs. */}
          <img src="/photos/hero.jpg" srcSet={photoSrcSet('/photos/hero.jpg')} sizes="100vw" alt="" loading="eager" fetchPriority="high" />
        </div>
        <svg className="flight" viewBox="0 0 1440 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <path className="route" d="M -40 420 C 280 370, 560 300, 840 235 C 1060 185, 1240 150, 1480 105" />
          <g className="plane">
            <path d="M0 0 22 -8 12 12 7 4 Z" fill="var(--lime)" transform="translate(-11 -2)" />
          </g>
        </svg>
        <div className="hero-inner">
          <h1>
            We plan.
            <br />
            <span className="lime">You travel.</span>
          </h1>
          <p className="hero-sub">{site.subline}</p>
          <div className="hero-actions">
            <PlanTripButton />
            <Link className="btn btn-ghost" href="#india">
              See All Trips
            </Link>
          </div>
        </div>
      </section>

      {/* Trust strip: taped ticket stubs */}
      <section className="section" aria-label="Why travellers trust IRL" style={{ paddingTop: '2.5rem' }}>
        <div className="container">
          <div className="grid-cards" style={{ gap: '1rem' }}>
            {trustStrip.map((line, i) => (
              <p key={line} className="stub" style={{ transform: `rotate(${[-1, 0.8, -0.6, 1.2][i]}deg)`, margin: 0 }}>
                {line}
              </p>
            ))}
          </div>
        </div>
      </section>

      {/* Group tours first: these trips already carry a date and a price, so they
          answer "when" and "how much" before the open-ended grids below. */}
      {groupTours.length > 0 ? (
        <section className="section" id="group-tours">
          <div className="container">
            <SectionHead
              title="Group tours with fixed dates"
              lead="Flights, hotels and sightseeing already arranged. Pick a date and we hold your seats."
            />
            <div className="grid-cards">
              {[...groupTours]
                .sort((a, b) => a.firstDate.localeCompare(b.firstDate))
                .slice(0, 4)
                .map((t) => (
                  <GroupTourCard key={t.slug} tour={t} />
                ))}
            </div>
            <p className="home-see-all">
              <Link className="btn btn-ghost" href="/group-tours/">
                See All Group Tours
              </Link>
            </p>
          </div>
        </section>
      ) : null}

      {/* Destination grids: a taste of each list, in data order, with the way
          through to the full list. The hero's "See All Trips" lands here. */}
      <section className="section home-trips" id="india">
        <div className="container">
          <SectionHead title="Where do you want to go?" lead="Every trip below is planned person to person. Ask for the price and we send it on WhatsApp." />
          <h3 className="hand home-trips-label">India Trips</h3>
          <div className="grid-cards">
            {homeIndia.map((d) => (
              <TripCard key={d.slug} slug={d.slug} name={d.name} durationShort={d.durationShort} photo={d.photo} code={d.code} fare={fare(d.priceFrom)} />
            ))}
          </div>
          <p className="home-see-all">
            <Link className="btn btn-ghost" href="/india-trips/">
              See All {indiaTrips.length} India Trips
            </Link>
          </p>
          <h3 className="hand home-trips-label home-trips-label-next">World Trips</h3>
          <div className="grid-cards">
            {homeWorld.map((d) => (
              <TripCard key={d.slug} slug={d.slug} name={d.name} durationShort={d.durationShort} photo={d.photo} code={d.code} fare={fare(d.priceFrom)} />
            ))}
          </div>
          <p className="home-see-all">
            <Link className="btn btn-ghost" href="/world-trips/">
              See All {worldTrips.length} World Trips
            </Link>
          </p>
          {[...homeIndia, ...homeWorld].some((d) => d.priceFrom) ? (
            <p className="fare-footnote">From prices are group rates, valid till {PRICES_VALID_UNTIL_LABEL}.</p>
          ) : null}
          <PhotoCreditLine />
        </div>
      </section>

      {/* Reviews: proof early, before the how-it-works explanation. They used to
          sit eight phone screens down, after most visitors had left. The Google
          stamp sits by the heading so the rating is read with the words. */}
      <section className="section">
        <div className="container">
          <div className="home-reviews-head">
            <SectionHead title="What our travellers say" lead="Real guests, in their own words." />
            <RatingStamp className="stub home-rating" />
          </div>
          <div className="grid-3 home-reviews">
            {guestReviews.map((r, i) => (
              <figure key={r.name} className="note" style={{ transform: `rotate(${[-0.6, 0.7, -0.4][i]}deg)` }}>
                <i className="tape" aria-hidden="true" />
                {r.photo ? <img className="review-photo" src={r.photo} alt={r.name} loading="lazy" /> : null}
                <blockquote>
                  <p>&ldquo;{r.text}&rdquo;</p>
                </blockquote>
                <figcaption className="review-byline hand">
                  <span>
                    {r.name}
                    {r.tag ? (
                      <>
                        <br />
                        <span style={{ fontWeight: 400 }}>{r.tag}</span>
                      </>
                    ) : null}
                  </span>
                </figcaption>
              </figure>
            ))}
          </div>
          {/* The Google link is the rating stamp above, so one button is enough here. */}
          <p className="home-see-all">
            <Link className="btn btn-ghost" href="/reviews/">
              Read All Reviews
            </Link>
          </p>
        </div>
      </section>

      {/* How it works, short */}
      <section className="section">
        <div className="container">
          <SectionHead title="Booking a trip with IRL is simple." />
          <div className="grid-3">
            {howItWorksShort.map((step, i) => (
              <div key={step.title} className="note" style={{ transform: `rotate(${[-0.8, 0.6, -0.5][i]}deg)` }}>
                <i className="tape" aria-hidden="true" />
                <p className="hand" style={{ color: 'var(--kumkum-deep)', fontWeight: 700, fontSize: '1.05rem' }}>
                  Step {i + 1}
                </p>
                <h3 style={{ margin: '0.25rem 0 0.5rem' }}>{step.title}</h3>
                <p>{step.text}</p>
              </div>
            ))}
          </div>
          <div style={{ marginTop: '2rem' }}>
            <Link className="btn btn-primary" href="/plan-my-trip/">
              Start Planning Now
            </Link>
          </div>
        </div>
      </section>

      {/* Seasonal strip */}
      <section className="section">
        <div className="container">
          <SectionHead title="Where to go this season" />
          <SeasonNow seasons={seasons} />
        </div>
      </section>

      {/* Why families trust IRL */}
      <section className="section">
        <div className="container grid-2" style={{ alignItems: 'center' }}>
          <div>
            <SectionHead title="A travel agency you can actually visit" />
            <p style={{ maxWidth: '46rem', marginBottom: '0.75rem' }}>
              In Real Life is based at Trade Center on Station Road, Kolhapur. Come to the office and plan your holiday
              face to face, or send us your requirements online. The same team helps with your itinerary, stays,
              transport, flights, visas where needed, and support during the trip.
            </p>
            <ul className="list-plain" style={{ maxWidth: '46rem' }}>
              {whyTrust.map((line) => (
                <li key={line} style={{ paddingBlock: '0.45rem' }}>
                  <IconCheck color="var(--marigold)" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
            <p style={{ marginTop: '1rem' }}>
              <Link className="home-more-link" href="/why-us/">
                Read all seven reasons
              </Link>
            </p>
          </div>
          <PhotoPrint
            src="/photos/kashmir.jpg"
            alt="A shikara resting among lotus leaves on Dal Lake"
            caption="Dal Lake. Somebody's first shikara ride."
            rotate={1.5}
            sizes="(max-width: 640px) 100vw, 50vw"
          />
        </div>
      </section>

      {/* Final CTA */}
      <section className="section">
        <div className="container">
          <div className="note" style={{ maxWidth: '44rem', marginInline: 'auto', textAlign: 'center', padding: '2.5rem 2rem' }}>
            <i className="tape" aria-hidden="true" />
            <h2>Your next trip starts with one message.</h2>
            <p style={{ margin: '0.75rem auto 1.5rem' }}>Tell us where you want to go. We will do the rest.</p>
            <PlanTripButton />
          </div>
        </div>
      </section>
    </>
  );
}
