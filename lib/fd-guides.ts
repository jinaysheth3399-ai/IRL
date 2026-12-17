// Region guides for the group tours: /group-tours/<region>/ (Japan, Europe...).
//
// Each guide answers what people ask search engines and AI assistants
// ("Japan cherry blossom group tour from India 2027, what does it cost?") in
// plain sentences, built from the same ERP data as the tour pages and rebuilt
// with every sync. Nothing here is typed by hand except GUIDE_COPY, which may
// only hold general, lasting facts (when a season usually falls). Never a
// price, a date or an inclusion: those come from the data or not at all.
//
// Server components only, like lib/fixed-departures.ts.

import {
  fdAsOf,
  fdBasis,
  groupTours,
  groupToursByRegion,
  longDate,
  monthName,
  rupees,
  type FdPlan,
  type FdTour,
} from '@/lib/fixed-departures';
import { site } from '@/lib/site';

type GuideCopy = {
  /** The h1 when "<Label> group tours from <city>" would not be what people search for. */
  heading?: string;
  /** What people call these trips: "Northern Lights" for Scandinavia. Default: the region label. */
  topic?: string;
  /** One or two sentences of general, lasting context. No prices, dates or promises. */
  context?: string;
  /** A season inside the region that gets its own sentence, e.g. cherry blossom in Japan. */
  focus?: { name: string; test: RegExp };
};

const GUIDE_COPY: Record<string, GuideCopy> = {
  japan: {
    focus: { name: 'cherry blossom', test: /cherry blossom|sakura/i },
    context:
      'In Japan the cherry trees usually bloom from late March to mid April, and the peak moves by a week or two from year to year, so no fixed date can promise full bloom.',
  },
  scandinavia: {
    heading: 'Northern Lights group tours to Scandinavia',
    topic: 'Northern Lights',
    context:
      'In the far north the Northern Lights season runs roughly from September to March. A sighting needs a dark, clear sky, so no tour can promise one.',
  },
};

export type FdGuideFaq = { q: string; a: string };

export type FdGuide = {
  /** The region key, which is also the address: /group-tours/japan/. */
  key: string;
  label: string;
  heading: string;
  topic: string;
  /** Soonest departure first, as on /group-tours/. */
  tours: FdTour[];
  /** The departure city when every tour includes flights from the same one. */
  from: string | null;
  /** "2027", or "2026 and 2027". */
  years: string;
  cheapest: FdTour | null;
  priciest: FdTour | null;
  /** The price basis, said once for the whole page. */
  basis: string;
  firstDate: string;
  lastDate: string;
  /** Open departures per month across all the tours, in order. */
  months: { month: string; count: number }[];
  /** The answer-first opening: two or three sentences. */
  lead: string;
  context: string | null;
  /** Factual one-liners: lowest price, shortest, longest, soonest. */
  picks: string[];
  faqs: FdGuideFaq[];
  description: string;
};

const plural = (n: number, one: string, many = `${one}s`) => (n === 1 ? one : many);

/** "the tour", "both tours", "all 6 tours" */
const allOf = (n: number) => (n === 1 ? 'the tour' : n === 2 ? 'both tours' : `all ${n} tours`);

/** "a, b and c" */
function andList(items: string[]): string {
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/** "2 March to 23 September 2027", or with both years when they differ. */
function dateRange(a: string, b: string): string {
  const [la, lb] = [longDate(a), longDate(b)];
  return a.slice(0, 4) === b.slice(0, 4) ? `${la.replace(/ \d{4}$/, '')} to ${lb}` : `${la} to ${lb}`;
}

/** The open dates of a tour across its plans; a date two plans share counts once. */
export function openDates(t: FdTour): string[] {
  return [...new Set(t.plans.flatMap((p) => p.departures.filter((d) => !d.soldOut).map((d) => d.date)))].sort();
}

/** A tour named with its nights, so two tours with one name stay apart. */
const named = (t: FdTour) => `${t.title} (${t.nights} nights)`;

function includedItems(p: FdPlan): string[] {
  return p.includedGroups.length ? p.includedGroups.flatMap((g) => g.items) : p.included;
}

const MEAL = /\b(breakfasts?|lunch(es)?|dinners?|meals?)\b/i;
/** A line that is about meals, not a tour that happens to include one ("Krabi 4 Island Tour with Lunch"). */
const MEAL_LINE =
  /^(\d+\s+(\S+\s+){0,2}(breakfasts?|lunch(es)?|dinners?|meals?)\b|daily\b|all meals\b|(breakfasts?|lunch(es)?|dinners?|meals?)\b|(half|full) board\b)/i;

/**
 * The meals line of the tour's cheapest plan, in the supplier's own words:
 * "6 Continental Breakfast, 2 Indian Lunches and 6 Indian Dinners (Choice of
 * Veg/Non Veg/Jain Food)". Counted or daily lines first; narrative lines from
 * a day plan ("Enjoy lunch while sailing...") never qualify. Null when the
 * plan names no meals.
 */
export function mealsLine(t: FdTour): string | null {
  const items = includedItems(t.plans[0]).filter((i) => MEAL.test(i) && MEAL_LINE.test(i) && i.length <= 140);
  if (!items.length) return null;
  const strong = items.filter((i) => /\d|daily|all meals|indian/i.test(i));
  const main = (strong.length ? strong : items)[0];
  if (/indian/i.test(main)) return main;
  const indian = items.find((i) => i !== main && /indian/i.test(i) && i.length <= 80);
  return indian ? `${main}; ${indian}` : main;
}

/**
 * True when a plan's meals line itself promises Indian meals. One Indian lunch
 * inside an island tour ("Coral Island Tour with Indian Lunch") does not count.
 */
export const hasIndianMeals = (t: FdTour) =>
  t.plans.some((p) => includedItems(p).some((i) => /indian/i.test(i) && MEAL.test(i) && MEAL_LINE.test(i)));
const hasJainChoice = (t: FdTour) => t.plans.some((p) => includedItems(p).some((i) => /jain/i.test(i)));
/** The supplier's own caveat on the Jain choice ("Jain Food where available"), kept when they say it. */
const jainOnlyWhereAvailable = (t: FdTour) =>
  t.plans.some((p) => includedItems(p).some((i) => /jain/i.test(i) && /where available/i.test(i)));

function buildGuide(key: string, label: string, tours: FdTour[]): FdGuide {
  const copy = GUIDE_COPY[key] ?? {};
  const topic = copy.topic ?? label;
  const n = tours.length;

  const cities = [...new Set(tours.map((t) => (t.flightsIncluded ? t.from : null)))];
  const from = cities.length === 1 && cities[0] ? cities[0] : null;
  const heading = copy.heading ?? (from ? `${label} group tours from ${from}` : `${label} group tours`);

  const dates = tours.flatMap(openDates).sort();
  const firstDate = dates[0] ?? tours[0].firstDate;
  const lastDate = dates[dates.length - 1] ?? tours[0].lastDate;
  const yearList = [...new Set(dates.map((d) => d.slice(0, 4)))];
  const years = andList(yearList);
  const oneYear = yearList.length === 1;
  const months: { month: string; count: number }[] = [];
  for (const d of dates) {
    const m = d.slice(0, 7);
    const last = months[months.length - 1];
    if (last && last.month === m) last.count++;
    else months.push({ month: m, count: 1 });
  }

  const priced = tours.filter((t) => t.fromPrice != null).sort((a, b) => a.fromPrice! - b.fromPrice!);
  const cheapest = priced[0] ?? null;
  const priciest = priced.length > 1 ? priced[priced.length - 1] : null;
  const bases = [...new Set(tours.map((t) => fdBasis(t)))];
  const basis = bases.length === 1 ? bases[0] : 'twin sharing; each tour says which flights are included';

  const focusTours = copy.focus ? tours.filter((t) => copy.focus!.test.test(`${t.title} ${t.theme}`)) : [];
  const focusDates = focusTours.flatMap(openDates).sort();
  const focusLine =
    copy.focus && focusTours.length && focusDates.length
      ? `The ${focusTours.length} ${copy.focus.name} ${plural(focusTours.length, 'tour')} ${plural(focusTours.length, 'departs', 'depart')} from ${dateRange(focusDates[0], focusDates[focusDates.length - 1])}.`
      : null;

  const lead = [
    `IRL offers ${n} ${topic} group ${plural(n, 'tour')} with fixed dates in ${years}${from ? `, flying from ${from}` : ''}.`,
    cheapest
      ? `Prices start at Rs ${rupees(cheapest.fromPrice!)} per person (${basis}) as on ${fdAsOf}. Departures run from ${dateRange(firstDate, lastDate)}.`
      : `Departures run from ${dateRange(firstDate, lastDate)}.`,
    focusLine,
  ]
    .filter(Boolean)
    .join(' ');

  // Factual one-liners, only where there is a real difference to point at.
  const picks: string[] = [];
  if (n > 1) {
    if (cheapest)
      picks.push(`Lowest starting price: ${named(cheapest)}, from Rs ${rupees(cheapest.fromPrice!)} per person.`);
    const byNights = [...tours].sort((a, b) => a.nights - b.nights);
    if (byNights[0].nights < byNights[1].nights)
      picks.push(`Shortest: ${named(byNights[0])}, ${byNights[0].route.map((r) => r.city).join(', ')}.`);
    const longest = byNights[byNights.length - 1];
    if (longest.nights > byNights[byNights.length - 2].nights)
      picks.push(
        `Longest: ${named(longest)}, ${longest.route.length} ${plural(longest.route.length, 'stop')}: ${longest.route.map((r) => r.city).join(', ')}.`,
      );
    const soonest = [...tours].sort((a, b) =>
      (openDates(a)[0] ?? a.firstDate).localeCompare(openDates(b)[0] ?? b.firstDate),
    )[0];
    picks.push(`Soonest departure: ${named(soonest)}, on ${longDate(openDates(soonest)[0] ?? soonest.firstDate)}.`);
  }

  const faqs: FdGuideFaq[] = [];
  if (cheapest) {
    faqs.push({
      q: `How much does a ${topic} group tour from India cost in ${years}?`,
      a: [
        `IRL's ${topic} group ${plural(n, 'tour starts', 'tours start')} at Rs ${rupees(cheapest.fromPrice!)} per person for ${named(cheapest)}.`,
        priciest && priciest.fromPrice! > cheapest.fromPrice!
          ? `The highest starting price is Rs ${rupees(priciest.fromPrice!)} per person, for ${named(priciest)}.`
          : null,
        `Prices are per person on ${basis}, as on ${fdAsOf}, and change with the date you pick. GST and TCS are extra as applicable.`,
      ]
        .filter(Boolean)
        .join(' '),
    });
  }
  faqs.push({
    q: `When do the ${topic} group tours depart?`,
    a: [
      `Open departures run from ${dateRange(firstDate, lastDate)}: ${months
        .map(
          (m) =>
            `${oneYear ? monthName(m.month).replace(/ \d{4}$/, '') : monthName(m.month)} (${m.count} ${plural(m.count, 'departure')})`,
        )
        .join(', ')}.`,
      focusLine,
      copy.context ?? null,
    ]
      .filter(Boolean)
      .join(' '),
  });

  const withFlights = tours.filter((t) => t.flightsIncluded);
  if (!withFlights.length) {
    // A region of land-only tours (Egypt, Dec 2026).
    const starts = [...new Set(tours.map((t) => t.route[0]?.city).filter((c): c is string => !!c))];
    faqs.push({
      q: 'Are flights included?',
      a: `No. ${n === 1 ? 'The tour is' : n === 2 ? 'Both tours are' : `All ${n} tours are`} land only, starting in ${andList(starts)}, and the prices do not include flights. We can book your flights separately, from Mumbai or another airport.`,
    });
  }
  if (withFlights.length) {
    const airlines = [...new Set(withFlights.map((t) => t.airline).filter((a): a is string => !!a))];
    const onAirlines = withFlights.every((t) => t.airline) && airlines.length ? `, on ${andList(airlines)}` : '';
    faqs.push({
      q: 'Are flights included?',
      a:
        withFlights.length === n && from
          ? `Yes. Flights from ${from} are included on ${allOf(n)}${onAirlines}. Each tour page lists its flights.`
          : `Flights are included on ${withFlights.length} of the ${n} tours. Each tour page says where its flights leave from, or where the tour starts.`,
    });
  }

  const tm = tours.filter((t) => t.tourManager);
  if (tm.length) {
    faqs.push({
      q: 'Is there a tour manager?',
      a:
        tm.length === n
          ? `Yes. A tour manager travels with the group on ${allOf(n)}.`
          : `A tour manager travels with the group on ${tm.length} of the ${n} tours: ${andList(tm.map(named))}.`,
    });
  }

  const indian = tours.filter(hasIndianMeals);
  if (indian.length) {
    const jain = indian.filter(hasJainChoice);
    faqs.push({
      q: 'Is Indian food included?',
      a: [
        `${indian.length === n ? (n === 1 ? 'The tour includes' : n === 2 ? 'Both tours include' : `All ${n} tours include`) : `${indian.length} of the ${n} tours include`} Indian meals in what is included.`,
        jain.length
          ? `${jain.length < indian.length ? `${jain.length} of them offer` : indian.length === 1 ? 'It offers' : 'They offer'} a choice of veg, non-veg or Jain food${jain.some(jainOnlyWhereAvailable) ? ' where available' : ''}.`
          : null,
        'How many meals are included differs by tour; the comparison above shows each one.',
      ]
        .filter(Boolean)
        .join(' '),
    });
  }

  const sizes = new Map<string, number>();
  for (const t of tours)
    if (t.group && /\d+\s*people/i.test(t.group)) sizes.set(t.group, (sizes.get(t.group) ?? 0) + 1);
  if (sizes.size) {
    faqs.push({
      q: 'How big are the groups?',
      a: `Each tour states its group size: ${andList(
        [...sizes].map(
          ([g, c]) => `${g.toLowerCase()} on ${c === n && n > 1 ? allOf(n) : `${c} ${plural(c, 'tour')}`}`,
        ),
      )}.`,
    });
  }

  const visa = tours.filter((t) => t.features.some((f) => /visa included/i.test(f)));
  if (visa.length) {
    faqs.push({
      q: 'Is the visa included?',
      a:
        visa.length === n
          ? `Yes, the visa is included on ${allOf(n)}.`
          : `The visa is included on ${visa.length} of the ${n} tours: ${andList(visa.map(named))}. For the others, each tour page lists what is included.`,
    });
  }

  if (from === 'Mumbai') {
    faqs.push({
      q: 'Can I join from Kolhapur?',
      a: `Yes. IRL is a travel company in Kolhapur, at ${site.address}. The flights leave from Mumbai, and we can arrange your travel from Kolhapur to the airport. You can book at the office or on WhatsApp.`,
    });
  }

  // Under the ~160 characters Google shows: the Kolhapur line goes first if it has to.
  const descriptionCore = [
    `${n} ${topic} group ${plural(n, 'tour')}${from ? ` from ${from}` : ''}, fixed ${years} dates`,
    cheapest ? `, from Rs ${rupees(cheapest.fromPrice!)} per person${withFlights.length === n ? ' with flights' : ''}` : '',
    '. Compare dates, meals and inclusions.',
  ].join('');
  const description =
    `${descriptionCore} Booked from Kolhapur.`.length <= 158 ? `${descriptionCore} Booked from Kolhapur.` : descriptionCore;

  return {
    key,
    label,
    heading,
    topic,
    tours,
    from,
    years,
    cheapest,
    priciest,
    basis,
    firstDate,
    lastDate,
    months,
    lead,
    context: copy.context ?? null,
    picks,
    faqs,
    description,
  };
}

/** One guide per region with at least one live tour, in the order of /group-tours/. */
export const fdGuides: FdGuide[] = groupToursByRegion().map((r) => buildGuide(r.key, r.label, r.tours));

// The guides share /group-tours/<x>/ with the tour pages. A tour slug always
// carries its nights ("japan-highlights-7-nights"), so it can never equal a
// region key; this stops the build if that ever changes.
for (const g of fdGuides) {
  if (groupTours.some((t) => t.slug === g.key))
    throw new Error(`Group tour slug "${g.key}" clashes with the ${g.label} guide`);
}

export function getFdGuide(key: string): FdGuide | undefined {
  return fdGuides.find((g) => g.key === key);
}
