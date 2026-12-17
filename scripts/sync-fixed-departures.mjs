/**
 * Pulls the fixed departures (group tours) out of the IRL ERP and writes what
 * the website may show into data/fixed-departures.json.
 *
 *   node ../IRLERP/node_modules/tsx/dist/cli.mjs scripts/sync-fixed-departures.mjs
 *   (add --no-photos to skip downloading pictures)
 *
 * The ERP stores the suppliers' NET prices and the suppliers' names. Neither
 * may ever reach this repo or the site, so this script is the only bridge and
 * it is strict about what crosses:
 *
 *   - A price is written only as net + the tour's own markup from the ERP
 *     (Settings, Fixed Tours). A tour without a real markup gets no price at
 *     all and is written as a draft: its page is not built until it is priced
 *     or listed in data/fixed-departures.config.json "forceLive".
 *   - Supplier web addresses are dropped. Photos are copied into
 *     public/photos/fd so no page links to a supplier's server.
 *   - The supplier's market-price comparison and terms sections are dropped.
 *   - The ERP's own guard (findSupplierName) is run over the final output and
 *     the script refuses to write if anything still names a supplier.
 *   - A tour an Admin hid from the team in the ERP is not published.
 *   - A departure priced far out of line (a typo at the source, like a Rs 23
 *     lakh Europe week) is left off and listed, never shown.
 *   - A tour that leaves the site sends its address to its region's list.
 *
 * The database is opened read-only. Nothing is ever written to the ERP.
 */
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ERP = resolve(ROOT, process.env.ERP_DIR ?? '../IRLERP');
const WITH_PHOTOS = !process.argv.includes('--no-photos');

/** A markup below this is a placeholder someone typed while testing, not a selling decision. */
const MIN_MARKUP = 1000;
/** A tour whose last open date is this close cannot be sold any more (visas, payment deadlines). */
const MIN_DAYS_AHEAD = 30;
/** Between the stops of a route: "2N Pattaya | 2N Bangkok" or "3N Phuket │ 2N Krabi". */
const ROUTE_SPLIT = /\s*[│|]\s*/;
/** A departure over this many times the usual price per night (all tours) is a source typo. */
const ODD_PER_NIGHT = 3;
/** Or over this many times its own plan's usual price, when the plan has 3 or more dates. */
const ODD_IN_PLAN = 2;
const GALLERY_MAX = 4;

const erpRequire = createRequire(join(ERP, 'package.json'));
const webRequire = createRequire(join(ROOT, 'package.json'));
const { Client } = erpRequire('pg');
const erp = (file) => import(pathToFileURL(join(ERP, 'src/lib/fixed-tours', file)).href);
const sections = await erp('sections.ts');
const schema = await erp('schema.ts');

// ---- read the ERP (read-only) ----------------------------------------------

function erpEnv() {
  const out = {};
  for (const line of readFileSync(join(ERP, '.env'), 'utf8').split(/\r?\n/)) {
    const m = /^([A-Z_]+)=(.*)$/.exec(line);
    if (m) out[m[1]] = m[2].replace(/^"|"$/g, '');
  }
  return out;
}

async function readErp() {
  const db = new Client({ connectionString: erpEnv().DATABASE_URL, ssl: { rejectUnauthorized: false } });
  await db.connect();
  try {
    await db.query('SET default_transaction_read_only = on');
    // The ERP keeps the first supplier's tours in one row and the second's as
    // one row per tour (fixedTours.tour.<id>, since 5 Dec 2026). The older
    // single row (fixedTours.snapshot.2) is still read in case it comes back.
    const res = await db.query('SELECT key, value FROM "Setting" WHERE key = ANY($1) OR key LIKE $2 OR key LIKE $3', [
      ['fixedTours.snapshot', 'fixedTours.snapshot.2', 'fixedTours.quoteSettings'],
      'fixedTours.tour.%',
      'fixedTours.hidden.%',
    ]);
    // "Hide from team" in the ERP's Fixed Tours: one row per hidden tour
    // (fixedTours.hidden.<id>, value a plain timestamp, not JSON). A tour the
    // team may not sell is not shown to the public either.
    const HIDDEN = 'fixedTours.hidden.';
    const hidden = new Set(res.rows.filter((r) => r.key.startsWith(HIDDEN)).map((r) => r.key.slice(HIDDEN.length)));
    const map = new Map(res.rows.filter((r) => !r.key.startsWith(HIDDEN)).map((r) => [r.key, JSON.parse(r.value)]));
    const first = map.get('fixedTours.snapshot');
    const perTour = [...map].filter(([k]) => k.startsWith('fixedTours.tour.')).map(([, v]) => v);
    const second = perTour.length
      ? { tours: perTour.map((v) => v.tour).filter(Boolean), syncedAt: perTour.map((v) => v.syncedAt).filter(Boolean).sort()[0] }
      : map.get('fixedTours.snapshot.2');
    const secondTours = (second?.tours ?? []).filter((t) => t.supplier === '2').sort((a, b) => b.id.localeCompare(a.id));
    if (!first?.tours?.length || !secondTours.length) {
      // An empty read must never wipe the site's tours. Stop and let a person look.
      throw new Error(`The ERP returned ${first?.tours?.length ?? 0} tours from the first supplier and ${secondTours.length} from the second. Not writing.`);
    }
    return {
      tours: [...first.tours.filter((t) => t.supplier === '1'), ...secondTours],
      syncedAt: [first?.syncedAt, second?.syncedAt].filter(Boolean).sort()[0] ?? new Date().toISOString(),
      settings: map.get('fixedTours.quoteSettings') ?? { defaultMarkup: 0, tourMarkup: {} },
      hidden,
    };
  } finally {
    await db.end();
  }
}

// ---- text ------------------------------------------------------------------

/** House voice: no em or en dashes, no trade jargon, no "Ex-BOM", one spelling per place. */
function plain(s) {
  return undash(
    s
      .replace(/\(SIC\)/g, '(shared coach)')
      .replace(/\bSIC\b/g, 'shared coach')
      .replace(/\s*[–—-]\s*NPF excluded/gi, ' (national park fee extra)')
      .replace(/\(NPF\)/g, '')
      .replace(/\bNPF\b/g, 'national park fee')
      // "Ex-Mumbai", "ex-Bangalore": trade shorthand for where the flights leave from.
      .replace(/\s*\(\s*Ex-?\s*(?:BOM|Mumbai)\s*\)/gi, ' from Mumbai')
      .replace(/\bEx-?\s*(?:BOM|Mumbai)\b/gi, 'from Mumbai')
      .replace(/\bEx-?\s*(?:BLR|Bangalore|Bengaluru)\b/gi, 'from Bengaluru')
      .replace(/\bEx-?\s*(Delhi|New Delhi|Chennai|Hyderabad|Kolkata|Pune|Ahmedabad|Kochi)\b/gi, (_, c) => `from ${c[0].toUpperCase()}${c.slice(1)}`)
      .replace(/\bBangalore\b/g, 'Bengaluru')
      .replace(/\bTromso\b/g, 'Tromsø')
      .replace(/\bHalong Bay\b/g, 'Ha Long Bay')
      .replace(/\bHalong cruise\b/g, 'Ha Long Bay cruise')
      // "Non Stop Direct ... (Roundtrip)": say it once, and say "return".
      .replace(/\bNon[\s-]?Stop Direct\b/gi, 'Non-stop')
      .replace(/\s*\(\s*round\s*-?\s*trip\s*\)/gi, ', return')
      // "For direct joiners": trade words for guests who book their own flights.
      .replace(/\bFor direct joiners\s*[-,:]\s*(?:flights and\s+)?/gi, 'If you book your own flights, ')
      .replace(/\bdirect joiners?\b/gi, 'guests who book their own flights')
      .replace(/\bmust be arranged independently\b/gi, 'you arrange them yourself')
      .replace(/\bat D-(\d+)\b/g, '$1 days before departure')
      .replace(/(\d)\s*[–—]\s*(\d)/g, '$1 to $2')
      .replace(/\s+[–—]\s+/g, ', ')
      .replace(/[–—]/g, '-')
      // "(shared coach) (national park fee extra)" reads as one bracket.
      .replace(/\)\s*\(/g, ', ')
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/ ,/g, ',')
      .trim(),
  );
}

/**
 * A hyphen with a space either side is a dash in disguise. Between numbers it
 * is a range ("08:00 to 14:30"). In a heading or a list line, one of them
 * splits a label from what follows ("Domestic flight: Hanoi to Da Nang"). In
 * prose, or when there are two (an aside), commas read better.
 */
function undash(s) {
  const t = s.replace(/(\d)\s+-\s+(\d)/g, '$1 to $2');
  const parts = t.split(/\s+-\s+/);
  if (parts.length === 1) return t;
  if (parts.length > 2 || /[.!?]\s/.test(t)) return parts.join(', ');
  return parts.join(': ');
}

/** Lines that carry an amount are the supplier's money, never ours to print. */
const hasMoney = (l) => /₹|\bINR\b|you can earn/i.test(l);
const dropMoney = (text) => text.split('\n').filter((l) => !hasMoney(l)).join('\n');

/** Machine fields (keys, codes, dates) are never reworded. */
const MACHINE = new Set(['key', 'slug', 'region', 'status', 'fromCode', 'toCode', 'date', 'firstDate', 'lastDate', 'months', 'photo', 'gallery']);

function deepPlain(v) {
  if (typeof v === 'string') return plain(v);
  if (Array.isArray(v)) return v.map(deepPlain);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, MACHINE.has(k) ? x : deepPlain(x)]));
  return v;
}

/** "Saver, Popular and Premium" */
const andList = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);

// ---- dates in day titles ---------------------------------------------------

// A day plan is numbered (Day 1, Day 2...). A supplier who also writes the
// calendar date into the title ("18 Feb - Arrival in Tokyo") ties it to one
// departure, and on every other date it is wrong: the Japan Hanami plan said
// 18 to 24 Feb while its only departure was 20 Feb. The date comes from the
// departure the visitor picks, so it is taken out of every title.
const MON = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?';
const DOM = '\\d{1,2}(?:st|nd|rd|th)?';
const WEEKDAY = '(?:(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?\\.?,?\\s+)?';
const A_DATE = `${WEEKDAY}(?:${DOM}\\s+${MON}|${MON}\\s+${DOM}|\\d{1,2}[/.]\\d{1,2}(?:[/.]\\d{2,4})?)\\b(?:,?\\s+\\d{4})?`;
const LEADING_DATE = new RegExp(`^\\s*${A_DATE}\\s*(?:[-–—:|,.]\\s*|\\s+)`, 'i');
const TRAILING_DATE = new RegExp(`\\s*[(\\[]\\s*${A_DATE}\\s*[)\\]]\\s*$`, 'i');

function undateTitle(title) {
  const out = title.replace(LEADING_DATE, '').replace(TRAILING_DATE, '').trim();
  return out || title;
}

// ---- star levels -----------------------------------------------------------

/** The lowest hotel level a text names ("4-star", "4 Star", "4★", "3-4 star"), or null. */
function starLevel(text) {
  let low = null;
  for (const m of String(text ?? '').matchAll(/\b(\d)(?:\s*(?:-|to|\/)\s*\d)?\s*(?:★|-?\s*stars?\b)/gi)) {
    low = low == null ? Number(m[1]) : Math.min(low, Number(m[1]));
  }
  return low;
}

const hotelLevels = (hotels) => hotels.map((h) => starLevel(`${h.hotel} ${h.room ?? ''}`)).filter((n) => n != null);

/** The lowest level a line may promise: the hotel in the city it names, else the plan's lowest. */
function floorFor(line, plan, planFloor) {
  const m = /^\s*\d+N\s+([^,(]+)/.exec(line);
  const inCity = m ? hotelLevels(plan.hotels.filter((h) => h.city.trim().toLowerCase() === m[1].trim().toLowerCase())) : [];
  return inCity.length ? Math.min(...inCity) : planFloor;
}

const sentences = (text) => text.split(/(?<=[.!?])\s+/);

/**
 * A star promise must hold for every hotel it covers. "Stay in good 4-star
 * hotels" on a tour with a 3-star night in Oslo and a 2-star one in Rovaniemi
 * is not true, so the line goes (the hotel list on the page states each
 * hotel's level). Nothing is reworded into a new claim. Returns what it took
 * out, for the log; starClashes() below is the gate that checks the result.
 */
function dropStarClaims(tour) {
  const dropped = [];
  const all = tour.plans.flatMap((p) => hotelLevels(p.hotels));
  if (!all.length) return dropped;
  const tourFloor = Math.min(...all);
  const keep = (text, floor) => {
    const claim = starLevel(text);
    if (claim == null || claim <= floor) return true;
    dropped.push(text);
    return false;
  };
  tour.highlights = tour.highlights.filter((h) => keep(h, tourFloor));
  tour.description = sentences(tour.description).filter((s) => keep(s, tourFloor)).join(' ');
  if (tour.hotelsLine && !keep(tour.hotelsLine, tourFloor)) tour.hotelsLine = null;
  for (const p of tour.plans) {
    const levels = hotelLevels(p.hotels);
    const planFloor = levels.length ? Math.min(...levels) : tourFloor;
    p.included = p.included.filter((line) => keep(line, floorFor(line, p, planFloor)));
    p.includedGroups = p.includedGroups.map((g) => ({ ...g, items: g.items.filter((line) => keep(line, floorFor(line, p, planFloor))) }));
    p.itinerary = p.itinerary.map((d) => ({
      ...d,
      paragraphs: d.paragraphs.map((para) => sentences(para).filter((s) => keep(s, planFloor)).join(' ')).filter(Boolean),
    }));
  }
  return dropped;
}

/**
 * The owner's fixes for supplier text that a tour's own details contradict
 * (data/fixed-departures.config.json "corrections", by tour key). The 7-night
 * Essence of Europe came in Dec 2026 with its 6-night twin's Milan and Lake
 * Como highlights and a night "in Bologna" that its hotel list puts in
 * Ferrara. "drop" takes out every line that holds the text (a highlight, an
 * included item); "replace" swaps text wherever it stands, as whole words
 * only, so a fix the ERP has since made itself ("Journe" now "Journey") is
 * left alone; "clear" empties a field the page then leaves out (the Egypt
 * tours' "Group of 6 people", which their own "Private Tours" contradicts,
 * until the supplier says which is true). Returns notes for the log, fixes
 * that matched nothing included.
 */
function applyCorrections(tour, fix) {
  if (!fix) return [];
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const drops = fix.drop ?? [];
  const swaps = (fix.replace ?? []).map(([from, to]) => ({ from, to, re: new RegExp(`${esc(from)}(?![\\p{L}\\p{N}])`, 'gu') }));
  const used = new Set();
  const walk = (v) => {
    if (typeof v === 'string') {
      for (const s of swaps) v = v.replace(s.re, () => (used.add(s.from), s.to));
      return v;
    }
    if (Array.isArray(v)) {
      return v
        .filter((x) => {
          const hit = typeof x === 'string' && drops.find((d) => x.includes(d));
          if (hit) used.add(hit);
          return !hit;
        })
        .map(walk);
    }
    if (v && typeof v === 'object') for (const k of Object.keys(v)) v[k] = walk(v[k]);
    return v;
  };
  walk(tour);
  const cleared = (fix.clear ?? []).filter((k) => tour[k] != null && tour[k] !== '');
  for (const k of cleared) tour[k] = null;
  return [
    ...(fix.clear ?? []).map((k) => (cleared.includes(k) ? `left out "${k}"` : `"${k}" was already empty, so it can come out of the config`)),
    ...drops.map((d) => (used.has(d) ? `took out the line with "${d}"` : `"${d}" matched nothing, so it can come out of the config`)),
    ...swaps.map((s) => (used.has(s.from) ? `"${s.from}" now reads "${s.to}"` : `"${s.from}" matched nothing, so it can come out of the config`)),
  ];
}

/** Every star promise still in the tour that a listed hotel contradicts. */
function starClashes(tour) {
  const all = tour.plans.flatMap((p) => hotelLevels(p.hotels));
  if (!all.length) return [];
  const tourFloor = Math.min(...all);
  const out = [];
  const check = (text, floor) => {
    const claim = starLevel(text);
    if (claim != null && claim > floor) out.push(text);
  };
  for (const h of tour.highlights) check(h, tourFloor);
  for (const s of sentences(tour.description)) check(s, tourFloor);
  if (tour.hotelsLine) check(tour.hotelsLine, tourFloor);
  for (const p of tour.plans) {
    const levels = hotelLevels(p.hotels);
    const planFloor = levels.length ? Math.min(...levels) : tourFloor;
    for (const line of [...p.included, ...p.includedGroups.flatMap((g) => g.items)]) check(line, floorFor(line, p, planFloor));
    for (const d of p.itinerary) for (const para of d.paragraphs) for (const s of sentences(para)) check(s, planFloor);
  }
  return out;
}

const slugify = (s) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{M}/gu, "")
    .replace(/ø/g, 'o')
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

// ---- grouping --------------------------------------------------------------

const REGIONS = [
  { key: 'thailand', label: 'Thailand', test: /phuket|krabi|bangkok|pattaya|samui/i },
  { key: 'vietnam', label: 'Vietnam', test: /hanoi|da nang|ho chi minh|halong|phu quoc/i },
  { key: 'japan', label: 'Japan', test: /tokyo|osaka|kyoto|hiroshima/i },
  { key: 'bhutan', label: 'Bhutan', test: /thimphu|paro|punakha/i },
  { key: 'scandinavia', label: 'Scandinavia', test: /oslo|helsinki|copenhagen|stockholm|rovaniemi|tromso/i },
  { key: 'egypt', label: 'Egypt', test: /egypt|cairo|giza|luxor|aswan/i },
  { key: 'europe', label: 'Europe', test: /./ },
];
const regionOf = (text) => REGIONS.find((r) => r.test.test(text));

// ---- one tour --------------------------------------------------------------

const sectionOf = (plan, kind) => plan.sections.find((s) => sections.sectionKind(s.title) === kind);

function buildPlan(t, plan, planNames, markup, today) {
  const hotelsSec = sectionOf(plan, 'hotels');
  const sightSec = sectionOf(plan, 'sightseeing');
  const itinSec = sectionOf(plan, 'itinerary');
  const incSec = sectionOf(plan, 'inclusions');
  const policySec = sectionOf(plan, 'policy');
  const flightSec = sectionOf(plan, 'flights');

  const hotels = hotelsSec ? sections.parseHotels(dropMoney(hotelsSec.text)) : null;
  const sights = sightSec ? sections.parseSightseeing(dropMoney(sightSec.text), planNames) : null;
  const itinerary = itinSec ? sections.parseItinerary(itinSec.text.split('\n').filter((l) => !/₹|\bINR\b/.test(l)).join('\n')) : null;
  const inc = incSec ? sections.parseInclusions(dropMoney(incSec.text)) : null;
  const incGroups = incSec ? sections.parseInclusionGroups(dropMoney(incSec.text)) : null;
  // Only the first supplier's short percentage policy is printed. The second
  // supplier's long terms mix its own deposits and fees into the text, and
  // IRL gives its customers their terms in writing with the quote.
  const policy = policySec && !/₹|\bINR\b/.test(policySec.text) ? sections.parseBulletGroups(policySec.text) : null;
  const flights = flightSec ? sections.parseFlights(dropMoney(flightSec.text)) : null;
  const flightNote = flightSec && !flights ? dropMoney(flightSec.text).split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 3) : [];

  const departures = plan.departures
    .filter((d) => d.date >= today && (d.soldOut || d.price != null))
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((d) => {
      const open = !d.soldOut && d.price != null;
      const out = { date: d.date };
      if (!open) out.soldOut = true;
      else if (markup != null) out.price = d.price + markup;
      return out;
    });
  const prices = departures.map((d) => d.price).filter((p) => p != null);

  return {
    name: plan.name,
    fromPrice: prices.length ? Math.min(...prices) : null,
    hotels: (hotels?.stays ?? []).map((s) => ({
      city: s.city,
      nights: Number(s.nights.replace(/\D/g, '')) || 0,
      hotel: s.hotel,
      room: s.room,
      meals: s.extras.filter(sections.isMealLine),
    })),
    sights: (sights?.items ?? []).map((i) => ({ name: i.name, included: i.status == null ? !/^not included$/i.test(sights.note ?? '') : /^included$/i.test(i.status) })),
    itinerary: (itinerary ?? []).map((d) => ({ ...d, title: undateTitle(d.title) })),
    included: incGroups ? [] : (inc?.included ?? []),
    includedGroups: incGroups ?? [],
    excluded: inc?.excluded ?? [],
    policy: (policy ?? []).filter((g) => g.items.length),
    flights: (flights?.legs ?? []).map((leg) => ({
      label: leg.label,
      segments: leg.items.filter((i) => i.kind === 'segment').map((i) => ({ route: i.segment.route, flightNo: i.segment.flightNo, times: i.segment.times })),
      layovers: leg.items.filter((i) => i.kind === 'layover').map((i) => i.text),
    })).filter((leg) => leg.segments.length),
    flightNote,
    features: sections.planFeatures(t.features ?? [], plan, planNames).map((f) => (/^flights$/i.test(f) ? 'Flights Included' : f)),
    departures,
  };
}

const ORIGINS = [
  { city: 'Bengaluru', code: 'BLR', test: /\bex-?\s*(bangalore|bengaluru)\b|\bBLR\s*-\s*[A-Z]{3}/i },
  { city: 'Delhi', code: 'DEL', test: /\bex-?\s*(new\s+)?delhi\b|^DEL\s*-\s*[A-Z]{3}/i },
  { city: 'Chennai', code: 'MAA', test: /\bex-?\s*chennai\b|\bMAA\s*-\s*[A-Z]{3}/i },
  { city: 'Hyderabad', code: 'HYD', test: /\bex-?\s*hyderabad\b|\bHYD\s*-\s*[A-Z]{3}/i },
];

/** Where the group flies from: Mumbai unless the flight details say another city. */
function originOf(t) {
  const text = [t.description ?? '', ...t.plans.flatMap((p) => p.sections.filter((s) => /^flight/i.test(s.title)).map((s) => s.text))].join('\n');
  const found = ORIGINS.find((o) => o.test.test(text));
  return found ? { from: found.city, fromCode: found.code } : { from: 'Mumbai', fromCode: 'BOM' };
}

/**
 * Airport codes for the tour card's route ("BOM ✈ SGN"), the same ticket
 * grammar as the trip cards' "KLH ✈ SXR". Where a city has more than one
 * airport and the flights do not say which, the city's own IATA code is used
 * (TYO, LON, PAR). A city missing here shows its name on the card instead.
 */
const AIRPORTS = [
  { test: /kansai/i, code: 'KIX' },
  { test: /haneda/i, code: 'HND' },
  { test: /narita/i, code: 'NRT' },
  { test: /\btokyo\b/i, code: 'TYO' },
  { test: /\bosaka\b/i, code: 'OSA' },
  { test: /\bphuket\b/i, code: 'HKT' },
  { test: /\bkrabi\b/i, code: 'KBV' },
  { test: /\bbangkok\b/i, code: 'BKK' },
  { test: /ho chi minh|saigon/i, code: 'SGN' },
  { test: /\bhanoi\b/i, code: 'HAN' },
  { test: /da nang/i, code: 'DAD' },
  { test: /phu quoc/i, code: 'PQC' },
  { test: /\bparo\b/i, code: 'PBH' },
  { test: /copenhagen/i, code: 'CPH' },
  { test: /\boslo\b/i, code: 'OSL' },
  { test: /stockholm/i, code: 'STO' },
  { test: /helsinki/i, code: 'HEL' },
  { test: /\blondon\b/i, code: 'LON' },
  { test: /edinburgh/i, code: 'EDI' },
  { test: /\bparis\b/i, code: 'PAR' },
  { test: /\brome\b/i, code: 'ROM' },
  { test: /\bmilan\b/i, code: 'MIL' },
  { test: /zurich/i, code: 'ZRH' },
  { test: /geneva/i, code: 'GVA' },
  { test: /amsterdam/i, code: 'AMS' },
  { test: /frankfurt/i, code: 'FRA' },
  { test: /munich/i, code: 'MUC' },
  { test: /vienna/i, code: 'VIE' },
  { test: /prague/i, code: 'PRG' },
  { test: /budapest/i, code: 'BUD' },
  { test: /barcelona/i, code: 'BCN' },
  { test: /madrid/i, code: 'MAD' },
  { test: /lisbon/i, code: 'LIS' },
];
const airportOf = (place) => AIRPORTS.find((a) => a.test.test(place ?? ''))?.code ?? null;

/**
 * The airport the group lands at: the onward flight's last stop, else "into
 * X" or a code chain ("BLR-SIN-NRT") in the flight note, else the first city
 * of the route. Null when none of those is a known airport.
 */
function arrivalCode(plans, route) {
  for (const p of plans) {
    const onward = p.flights.find((leg) => !/return/i.test(leg.label)) ?? p.flights[0];
    const last = onward?.segments[onward.segments.length - 1]?.route.split(/→|->/).pop() ?? '';
    const code = /\(([A-Z]{3})\)/.exec(last)?.[1] ?? /^\s*([A-Z]{3})\s*$/.exec(last)?.[1] ?? (last ? airportOf(last) : null);
    if (code) return code;
    for (const line of p.flightNote) {
      const into = /\binto\s+([^,()]+?)\s*(?:\(([A-Z]{3})\))?\s*(?=,|\bout\b|\)|$)/i.exec(line);
      if (into) {
        const c = into[2] ?? airportOf(into[1]);
        if (c) return c;
      }
      const chain = /\b[A-Z]{3}(?:-[A-Z]{3})+\b/.exec(line)?.[0];
      if (chain) return chain.split('-').pop();
    }
  }
  return airportOf(route[0]?.city);
}

/**
 * The tags at the top of a tour page speak for the whole tour, so each must
 * hold for every plan. One that only some plans carry says which ("Sightseeing
 * except Combo plan"), as the Combo plan on the Phuket tours has no sightseeing.
 */
function tourFeatures(plans, fallback) {
  if (plans.length < 2) return plans[0]?.features ?? fallback;
  const all = [...new Set(plans.flatMap((p) => p.features))];
  return all.map((f) => {
    const have = plans.filter((p) => p.features.includes(f)).map((p) => p.name);
    if (have.length === plans.length) return f;
    const base = f.replace(/\s+included$/i, '');
    const missing = plans.filter((p) => !p.features.includes(f)).map((p) => p.name);
    return missing.length <= have.length
      ? `${base} except ${andList(missing)} plan${missing.length > 1 ? 's' : ''}`
      : `${base} in ${andList(have)} plan${have.length > 1 ? 's' : ''} only`;
  });
}

function buildTour(t, settings, today, cutoff) {
  const openDates = t.plans.flatMap((p) => p.departures.filter((d) => d.date >= today && !d.soldOut && d.price != null).map((d) => d.date)).sort();
  if (!openDates.length) return { skip: 'no open dates' };
  if (openDates[openDates.length - 1] < cutoff) return { skip: `last open date ${openDates[openDates.length - 1]} is under ${MIN_DAYS_AHEAD} days away` };

  const rawMarkup = settings.tourMarkup?.[t.id] ?? settings.defaultMarkup ?? 0;
  const markup = rawMarkup >= MIN_MARKUP ? rawMarkup : null;
  const draftReason = markup != null ? null : rawMarkup > 0 ? `markup in the ERP is only Rs ${rawMarkup}, which looks like a test value` : 'no markup set in the ERP';

  const special = /solo travel/i.test(`${t.card?.title ?? ''} ${t.card?.group ?? ''}`) ? ' Solo Travel Special' : '';
  const title = t.title.replace(/\s*[-–—]?\s*20\d\d\s*$/, '').trim() + special;
  // The supplier's title only provides a stable key. The name a visitor sees
  // comes from data/fixed-departures.config.json "names" (pattern
  // "Place: theme", nights never in the name), applied in the main loop.
  // Stops are split by "│" on most tours and by a plain "|" on some (Pattaya Bangkok, Dec 2026).
  const route = t.route.split(ROUTE_SPLIT).map((part) => {
    const m = /^\s*(\d+)N\s+(.+?)\s*$/.exec(part);
    return m ? { city: m[2], nights: Number(m[1]) } : { city: part.trim(), nights: 0 };
  });
  const nights = route.reduce((n, r) => n + r.nights, 0);
  // A route that did not read cleanly must not reach a page as "2 nights in Pattaya | 2N Bangkok".
  const titleNights = Number(/^(\d+)N\b/i.exec(t.title)?.[1] ?? 0);
  if (route.some((r) => !r.nights) || (titleNights && titleNights !== nights)) {
    return { skip: `route "${t.route}" reads as ${nights} nights${titleNights ? `, the title says ${titleNights}` : ''}; check how the stops are written` };
  }
  const dayTag = (t.card?.tags ?? []).map((x) => /^(\d+)\s+days$/i.exec(x)).find(Boolean);
  const region = regionOf(`${t.title} ${t.route}`);
  const planNames = t.plans.map((p) => p.name);
  const plans = t.plans.map((p) => buildPlan(t, p, planNames, markup, today)).filter((p) => p.departures.some((d) => !d.soldOut));
  // The supplier's tags can contradict its own fine print (the Egypt tours: "Visa
  // Included" on the card, "Egypt entry visa charges" under Exclusions). The fine print wins.
  const visaExcluded = plans.some((p) => p.excluded.some((x) => /\bvisa\b/i.test(x)));
  const keepFeature = (f) => !(visaExcluded && /\bvisa\b/i.test(f));
  for (const p of plans) p.features = p.features.filter(keepFeature);
  const prices = plans.map((p) => p.fromPrice).filter((p) => p != null);
  const airline = /-\s*(.+?)\s+flight/i.exec(t.card?.flight ?? '')?.[1] ?? null;

  return {
    tour: {
      key: slugify(title),
      supplierTitle: title.replace(/\s+-\s+/g, ': '),
      region: region.key,
      regionLabel: region.label,
      status: markup != null ? 'live' : 'draft',
      draftReason,
      nights,
      days: dayTag ? Number(dayTag[1]) : nights + 1,
      route,
      // The supplier lists these under Mumbai departures, but a few fly from
      // elsewhere (Japan Hanami flies from Bengaluru). Read it off the flights.
      ...originOf(t),
      toCode: arrivalCode(plans, route),
      airline,
      // The price basis says "flights included", so every plan must include them.
      flightsIncluded: plans.length
        ? plans.every((p) => p.features.some((f) => /flights?/i.test(f)))
        : (t.features ?? []).some((f) => /flights?/i.test(f)),
      features: tourFeatures(plans, (t.features ?? []).map((f) => (/^flights$/i.test(f) ? 'Flights Included' : f)).filter(keepFeature)),
      group: t.card?.group ?? null,
      tourManager: (t.features ?? []).some((f) => /tour manager/i.test(f)) || (t.card?.tags ?? []).some((x) => /tour manager/i.test(x)),
      hotelsLine: t.card?.hotels ?? null,
      description: t.description ?? '',
      highlights: t.highlights ?? [],
      fromPrice: prices.length ? Math.min(...prices) : null,
      firstDate: openDates[0],
      lastDate: openDates[openDates.length - 1],
      months: [...new Set(openDates.map((d) => d.slice(0, 7)))],
      photo: null,
      gallery: [],
      plans,
    },
    photos: [t.image, ...(t.gallery ?? []).map((g) => g.src)].filter(Boolean),
  };
}

// ---- photos ----------------------------------------------------------------

async function savePhoto(url, file, width) {
  if (existsSync(file)) return true;
  try {
    const res = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0' } });
    if (!res.ok) return false;
    const sharp = webRequire('sharp');
    const buf = await sharp(Buffer.from(await res.arrayBuffer())).rotate().resize({ width, withoutEnlargement: true }).jpeg({ quality: 74, mozjpeg: true }).toBuffer();
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, buf);
    return true;
  } catch {
    return false;
  }
}

async function attachPhotos(tour, urls) {
  const dir = join(ROOT, 'public/photos/fd', tour.key);
  const web = `/photos/fd/${tour.key}`;
  const unique = [...new Set(urls)];
  if (unique[0] && (await savePhoto(unique[0], join(dir, 'cover.jpg'), 1600))) {
    tour.photo = `${web}/cover.jpg`;
    // The smaller copies: 640px for the tour cards, 1080px for photos on phones
    // (components/ui.tsx photoSrcSet expects both beside every cover).
    const small = join(dir, 'cover-640.jpg');
    if (!existsSync(small)) await webRequire('sharp')(join(dir, 'cover.jpg')).resize({ width: 640 }).jpeg({ quality: 70, mozjpeg: true }).toFile(small);
    const mid = join(dir, 'cover-1080.jpg');
    if (!existsSync(mid)) await webRequire('sharp')(join(dir, 'cover.jpg')).resize({ width: 1080 }).jpeg({ quality: 72, mozjpeg: true }).toFile(mid);
  }
  // Drafts are not built, so they only need their cover until they go live.
  if (tour.status !== 'live') return;
  let n = 0;
  for (const url of unique.slice(1)) {
    if (n >= GALLERY_MAX) break;
    if (await savePhoto(url, join(dir, `g${n + 1}.jpg`), 1200)) tour.gallery.push(`${web}/g${++n}.jpg`);
  }
}

// ---- prices that cannot be right -------------------------------------------

const nightsOf = (t) => t.route.split(ROUTE_SPLIT).reduce((n, part) => n + Number(/^\s*(\d+)N\s/.exec(part)?.[1] ?? 0), 0);
const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/**
 * Leaves off any open departure whose price is far out of line: several times
 * the usual price per night across all tours, or twice its own plan's usual
 * price. That is a typo at the source (Glimpses of Europe 2026 once came in at
 * Rs 23 lakh a person, about 2.9 lakh a night against the usual 30,000), and a
 * visitor from an ad must never see it. The ERP still shows it to the team.
 */
function dropOddPrices(list, today) {
  const isOpen = (d) => d.date >= today && !d.soldOut && d.price != null;
  const perNight = list.flatMap((t) => {
    const n = nightsOf(t);
    return n ? t.plans.flatMap((p) => p.departures.filter(isOpen).map((d) => d.price / n)) : [];
  });
  const usual = perNight.length ? median(perNight) : Infinity;
  const notes = [];
  const cleaned = list.map((t) => {
    const n = nightsOf(t);
    const plans = t.plans.map((p) => {
      const open = p.departures.filter(isOpen).map((d) => d.price);
      const planUsual = open.length >= 3 ? median(open) : null;
      const departures = p.departures.filter((d) => {
        if (!isOpen(d)) return true;
        const odd = (n > 0 && d.price / n > usual * ODD_PER_NIGHT) || (planUsual != null && d.price > planUsual * ODD_IN_PLAN);
        if (odd) notes.push(`${t.title}${p.name ? `, ${p.name}` : ''}, ${d.date}: about Rs ${Math.round(d.price / Math.max(n, 1) / 1000)}k a night, usual Rs ${Math.round(usual / 1000)}k`);
        return !odd;
      });
      return { ...p, departures };
    });
    return { ...t, plans };
  });
  return { cleaned, notes };
}

// ---- main ------------------------------------------------------------------

const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const now = new Date();
const today = ymd(now);
const cutoff = ymd(new Date(now.getTime() + MIN_DAYS_AHEAD * 86400000));

const { tours: erpTours, syncedAt, settings, hidden } = await readErp();
const { cleaned: source, notes: oddPrices } = dropOddPrices(erpTours, today);
const config = JSON.parse(readFileSync(join(ROOT, 'data/fixed-departures.config.json'), 'utf8'));
const names = config.names ?? {};
const tours = [];
const skipped = [];
const unnamed = [];
const starsDropped = [];
const corrected = [];
const slugs = new Set();
const labels = new Set();

/** The place a new, not yet named tour is filed under until the owner names it. */
const PLACE = { thailand: 'Thailand', vietnam: 'Vietnam', japan: 'Japan', bhutan: 'Bhutan', scandinavia: 'Scandinavia', egypt: 'Egypt', europe: 'Europe' };

// The addresses each tour had before this sync, to redirect any that change.
const previous = existsSync(join(ROOT, 'data/fixed-departures.json'))
  ? JSON.parse(readFileSync(join(ROOT, 'data/fixed-departures.json'), 'utf8')).tours ?? []
  : [];

const builtTours = [];
for (const t of source) {
  if (hidden.has(t.id)) {
    skipped.push(`${t.title}: hidden from the team in the ERP`);
    continue;
  }
  const built = buildTour(t, settings, today, cutoff);
  if (built.skip) {
    skipped.push(`${t.title}: ${built.skip}`);
    continue;
  }
  builtTours.push(built);
}

// Two supplier tours can share a name and differ only in length (Essence of
// Europe, 6 and 7 nights, Dec 2026). The key picks the tour's name, its photo
// folder and where its old address redirects, so each needs its own. The twin
// that had the plain key on the site keeps it; the other gets "-7-nights" on
// the end, and keeps that for good once it is named in the config or synced.
{
  const twins = Map.groupBy(builtTours, (b) => b.tour.key);
  const used = new Set();
  for (const [key, group] of twins) {
    const ownKey = (b) => `${key}-${b.tour.nights}-nights`;
    const known = (k) => k in names || previous.some((p) => p.key === k);
    for (const b of group) if (known(ownKey(b))) b.tour.key = ownKey(b);
    const plain = group.filter((b) => b.tour.key === key);
    const had = (b, live) => previous.some((p) => p.key === key && p.nights === b.tour.nights && (!live || p.status === 'live'));
    const keeper = plain.find((b) => had(b, true)) ?? plain.find((b) => had(b, false)) ?? plain[0];
    for (const b of plain) if (b !== keeper) b.tour.key = ownKey(b);
    for (const b of group) {
      const base = b.tour.key;
      for (let i = 2; used.has(b.tour.key); i++) b.tour.key = `${base}-${i}`;
      used.add(b.tour.key);
    }
  }
}

for (const built of builtTours) {
  const tour = deepPlain(built.tour);
  for (const note of applyCorrections(tour, config.corrections?.[tour.key])) corrected.push(`${tour.key}: ${note}`);
  for (const line of dropStarClaims(tour)) starsDropped.push(`${tour.key}: ${line}`);
  const name = names[tour.key] ?? `${PLACE[tour.region] ?? tour.regionLabel}: ${tour.supplierTitle.replace(/^\d+N\s+/, '')}`;
  if (!names[tour.key]) unnamed.push(`${tour.key}  (shown for now as "${name}")`);
  const cut = name.indexOf(': ');
  tour.title = name;
  tour.place = cut > 0 ? name.slice(0, cut) : tour.regionLabel;
  tour.theme = cut > 0 ? name.slice(cut + 2) : name;
  // Two tours may share a name and differ in length (Phuket & Krabi, 4 and 5
  // nights), so the address and the enquiry label carry the nights.
  const base = slugify(`${name} ${tour.nights} nights`);
  let slug = base;
  for (let i = 2; slugs.has(slug); i++) slug = `${base}-${i}`;
  tour.slug = slug;
  slugs.add(slug);
  let label = `${name} (${tour.nights} nights)`;
  for (let i = 2; labels.has(label); i++) label = `${name} (${tour.nights} nights, ${i})`;
  tour.label = label;
  labels.add(label);
  if (config.hold.includes(tour.key) || config.hold.includes(slug)) {
    tour.status = 'draft';
    tour.draftReason = 'held back in data/fixed-departures.config.json';
  } else if (config.forceLive.includes(tour.key) || config.forceLive.includes(slug)) {
    tour.status = 'live';
    tour.draftReason = null;
  }
  if (WITH_PHOTOS) await attachPhotos(tour, built.photos);
  else if (existsSync(join(ROOT, 'public/photos/fd', tour.key, 'cover.jpg'))) tour.photo = `/photos/fd/${tour.key}/cover.jpg`;
  tours.push(tour);
}

const out = { syncedAt, builtOn: today, tours };

// The gate. Nothing below may be weakened to make a sync pass.
const named = schema.findSupplierName(out);
if (named) throw new Error(`Refusing to write: the output still names a supplier ("${named}").`);
const json = JSON.stringify(out, null, 1);
if (/https?:\/\//i.test(json)) throw new Error('Refusing to write: the output carries a web address.');
for (const t of tours) {
  const prices = t.plans.flatMap((p) => p.departures.map((d) => d.price)).filter((p) => p != null);
  if (t.status === 'draft' && (prices.length || t.fromPrice != null) && !config.hold.includes(t.key) && !config.hold.includes(t.slug)) {
    throw new Error(`Refusing to write: draft "${t.title}" has a price.`);
  }
  // A day title must not carry a calendar date: the visitor's departure sets the dates.
  for (const p of t.plans) {
    const dated = p.itinerary.find((d) => LEADING_DATE.test(d.title) || TRAILING_DATE.test(d.title));
    if (dated) throw new Error(`Refusing to write: "${t.title}" has a dated day title ("${dated.title}").`);
  }
  // A star promise a listed hotel contradicts is not true.
  const clash = starClashes(t)[0];
  if (clash) throw new Error(`Refusing to write: "${t.title}" promises more stars than its hotels ("${clash}").`);
}

writeFileSync(join(ROOT, 'data/fixed-departures.json'), json + '\n');
const live = tours.filter((t) => t.status === 'live');
writeFileSync(
  join(ROOT, 'data/fixed-departure-names.json'),
  JSON.stringify(live.map((t) => t.label), null, 1) + '\n',
);

// Old addresses keep working: every tour whose address changed gets a
// permanent redirect, and older redirects that pointed at it follow along.
{
  const file = join(ROOT, 'vercel.json');
  const vercel = JSON.parse(readFileSync(file, 'utf8'));
  // A live tour whose address changed points at its new page for good. A live
  // tour that left the site (dropped at the source, hidden, unpriced) points at
  // its region's guide (/group-tours/japan/), temporarily, so a browser doesn't
  // remember it if the tour comes back (a page that exists again always wins,
  // see below). A region with no live tour has no guide, so it falls back to
  // the whole list.
  const liveByKey = new Map(tours.filter((t) => t.status === 'live').map((t) => [t.key, t.slug]));
  const liveRegions = new Set(tours.filter((t) => t.status === 'live').map((t) => t.region));
  const allRegions = new Set([...tours, ...previous].map((t) => t.region));
  const regionPage = (region) => (liveRegions.has(region) ? `/group-tours/${region}/` : '/group-tours/');
  const moved = new Map();
  const gone = [];
  for (const p of previous) {
    if (p.status !== 'live') continue;
    const slugNow = liveByKey.get(p.key ?? p.slug);
    if (slugNow === p.slug) continue;
    if (slugNow) moved.set(p.slug, { destination: `/group-tours/${slugNow}/`, permanent: true });
    else {
      const list = regionPage(p.region);
      moved.set(p.slug, { destination: list, permanent: false });
      gone.push(`${p.title}  /group-tours/${p.slug}/ now goes to ${list}`);
    }
  }
  const redirects = (vercel.redirects ?? []).map((r) => {
    const m = /^\/group-tours\/([^/?]+)\/?$/.exec(r.destination);
    if (m && moved.has(m[1])) return { ...r, ...moved.get(m[1]) };
    // Older redirects to the ?region= filter, or to a guide whose region has no
    // tour left, go to the region's guide or the whole list.
    const q = /^\/group-tours\/\?region=([^&/]+)$/.exec(r.destination);
    if (q) return { ...r, destination: regionPage(q[1]) };
    if (m && allRegions.has(m[1]) && !liveRegions.has(m[1])) return { ...r, destination: '/group-tours/' };
    return r;
  });
  for (const [from, to] of moved) {
    for (const tail of ['', '/']) {
      const source = `/group-tours/${from}${tail}`;
      if (!redirects.some((r) => r.source === source)) redirects.push({ source, ...to });
    }
  }
  // A redirect must never shadow a page that exists now: a tour or a region guide.
  const liveSlugs = new Set(tours.filter((t) => t.status === 'live').map((t) => t.slug));
  vercel.redirects = redirects.filter((r) => {
    const m = /^\/group-tours\/([^/]+)\/?$/.exec(r.source);
    return !m || (!liveSlugs.has(m[1]) && !liveRegions.has(m[1]));
  });
  writeFileSync(file, JSON.stringify(vercel, null, 2) + '\n');
  if (moved.size) console.log(`\nREDIRECTED ${moved.size} old addresses in vercel.json.`);
  if (gone.length) {
    console.log(`\nLEFT THE SITE since the last sync (${gone.length})`);
    for (const g of gone) console.log(`  ${g}`);
  }
}

const rupees = (n) => (n == null ? 'no price' : 'Rs ' + n.toLocaleString('en-IN'));
console.log(`\nLIVE (${live.length})`);
for (const t of live) console.log(`  ${t.regionLabel.padEnd(14)} ${t.title.padEnd(44)} ${rupees(t.fromPrice).padEnd(14)} ${t.firstDate} to ${t.lastDate}  /group-tours/${t.slug}/`);
console.log(`\nDRAFT, built but not published (${tours.length - live.length})`);
for (const t of tours.filter((x) => x.status !== 'live')) console.log(`  ${t.regionLabel.padEnd(14)} ${t.title.padEnd(52)} ${t.draftReason}`);
if (corrected.length) {
  console.log(`\nSUPPLIER TEXT CORRECTED, from "corrections" in data/fixed-departures.config.json (${corrected.length})`);
  for (const s of corrected) console.log(`  ${s}`);
}
if (starsDropped.length) {
  console.log(`\nSTAR CLAIMS TAKEN OUT, a listed hotel is below them (${starsDropped.length})`);
  for (const s of starsDropped) console.log(`  ${s}`);
}
if (unnamed.length) {
  console.log(`\nNEEDS A NAME in data/fixed-departures.config.json (${unnamed.length})`);
  for (const u of unnamed) console.log(`  ${u}`);
}
if (oddPrices.length) {
  console.log(`\nPRICE LOOKS WRONG, date left off the site (${oddPrices.length})`);
  for (const s of oddPrices) console.log(`  ${s}`);
}
console.log(`\nSKIPPED (${skipped.length})`);
for (const s of skipped) console.log(`  ${s}`);
console.log(`\nWrote data/fixed-departures.json (${Math.round(json.length / 1024)} KB), ERP read at ${syncedAt}.`);
