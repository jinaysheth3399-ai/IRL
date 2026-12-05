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
    const res = await db.query('SELECT key, value FROM "Setting" WHERE key = ANY($1) OR key LIKE $2', [
      ['fixedTours.snapshot', 'fixedTours.snapshot.2', 'fixedTours.quoteSettings'],
      'fixedTours.tour.%',
    ]);
    const map = new Map(res.rows.map((r) => [r.key, JSON.parse(r.value)]));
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
    };
  } finally {
    await db.end();
  }
}

// ---- text ------------------------------------------------------------------

/** House voice: no em or en dashes, no trade jargon, no "Ex-BOM". */
function plain(s) {
  return s
    .replace(/\(SIC\)/g, '(shared coach)')
    .replace(/\bSIC\b/g, 'shared coach')
    .replace(/\s*[–—-]\s*NPF excluded/gi, ' (national park fee extra)')
    .replace(/\(NPF\)/g, '')
    .replace(/\bNPF\b/g, 'national park fee')
    .replace(/\(\s*Ex-?\s*Mumbai\s*\)/gi, '(from Mumbai)')
    .replace(/\bEx-?\s*(BOM|Mumbai)\b/gi, 'from Mumbai')
    .replace(/\bat D-(\d+)\b/g, '$1 days before departure')
    .replace(/(\d)\s*[–—]\s*(\d)/g, '$1 to $2')
    .replace(/\s+[–—]\s+/g, ', ')
    .replace(/[–—]/g, '-')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/ ,/g, ',')
    .trim();
}

/** Lines that carry an amount are the supplier's money, never ours to print. */
const hasMoney = (l) => /₹|\bINR\b|you can earn/i.test(l);
const dropMoney = (text) => text.split('\n').filter((l) => !hasMoney(l)).join('\n');

function deepPlain(v) {
  if (typeof v === 'string') return plain(v);
  if (Array.isArray(v)) return v.map(deepPlain);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deepPlain(x)]));
  return v;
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
    itinerary: itinerary ?? [],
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
  const route = t.route.split('│').map((part) => {
    const m = /^\s*(\d+)N\s+(.+?)\s*$/.exec(part);
    return m ? { city: m[2], nights: Number(m[1]) } : { city: part.trim(), nights: 0 };
  });
  const nights = route.reduce((n, r) => n + r.nights, 0);
  const dayTag = (t.card?.tags ?? []).map((x) => /^(\d+)\s+days$/i.exec(x)).find(Boolean);
  const region = regionOf(`${t.title} ${t.route}`);
  const planNames = t.plans.map((p) => p.name);
  const plans = t.plans.map((p) => buildPlan(t, p, planNames, markup, today)).filter((p) => p.departures.some((d) => !d.soldOut));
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
      airline,
      flightsIncluded: (t.features ?? []).some((f) => /flights?/i.test(f)),
      features: (t.features ?? []).map((f) => (/^flights$/i.test(f) ? 'Flights Included' : f)),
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
    // The small copy the tour cards load on phones.
    const small = join(dir, 'cover-640.jpg');
    if (!existsSync(small)) await webRequire('sharp')(join(dir, 'cover.jpg')).resize({ width: 640 }).jpeg({ quality: 70, mozjpeg: true }).toFile(small);
  }
  // Drafts are not built, so they only need their cover until they go live.
  if (tour.status !== 'live') return;
  let n = 0;
  for (const url of unique.slice(1)) {
    if (n >= GALLERY_MAX) break;
    if (await savePhoto(url, join(dir, `g${n + 1}.jpg`), 1200)) tour.gallery.push(`${web}/g${++n}.jpg`);
  }
}

// ---- main ------------------------------------------------------------------

const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const now = new Date();
const today = ymd(now);
const cutoff = ymd(new Date(now.getTime() + MIN_DAYS_AHEAD * 86400000));

const { tours: source, syncedAt, settings } = await readErp();
const config = JSON.parse(readFileSync(join(ROOT, 'data/fixed-departures.config.json'), 'utf8'));
const names = config.names ?? {};
const tours = [];
const skipped = [];
const unnamed = [];
const slugs = new Set();
const labels = new Set();

/** The place a new, not yet named tour is filed under until the owner names it. */
const PLACE = { thailand: 'Thailand', vietnam: 'Vietnam', japan: 'Japan', bhutan: 'Bhutan', scandinavia: 'Scandinavia', europe: 'Europe' };

// The addresses each tour had before this sync, to redirect any that change.
const previous = existsSync(join(ROOT, 'data/fixed-departures.json'))
  ? JSON.parse(readFileSync(join(ROOT, 'data/fixed-departures.json'), 'utf8')).tours ?? []
  : [];
const previousSlug = new Map(previous.map((p) => [p.key ?? p.slug, p.slug]));

for (const t of source) {
  const built = buildTour(t, settings, today, cutoff);
  if (built.skip) {
    skipped.push(`${t.title}: ${built.skip}`);
    continue;
  }
  const tour = deepPlain(built.tour);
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
  const moved = new Map();
  for (const t of tours) {
    const old = previousSlug.get(t.key);
    if (old && old !== t.slug) moved.set(old, t.slug);
  }
  const redirects = (vercel.redirects ?? []).map((r) => {
    const m = /^\/group-tours\/([^/]+)\/?$/.exec(r.destination);
    if (!m || !moved.has(m[1])) return r;
    return { ...r, destination: r.destination.replace(m[1], moved.get(m[1])) };
  });
  for (const [from, to] of moved) {
    for (const tail of ['', '/']) {
      const source = `/group-tours/${from}${tail}`;
      if (!redirects.some((r) => r.source === source)) redirects.push({ source, destination: `/group-tours/${to}/`, permanent: true });
    }
  }
  // A redirect must never shadow a page that exists now.
  const liveSlugs = new Set(tours.filter((t) => t.status === 'live').map((t) => t.slug));
  vercel.redirects = redirects.filter((r) => {
    const m = /^\/group-tours\/([^/]+)\/?$/.exec(r.source);
    return !m || !liveSlugs.has(m[1]);
  });
  writeFileSync(file, JSON.stringify(vercel, null, 2) + '\n');
  if (moved.size) console.log(`\nREDIRECTED ${moved.size} old addresses in vercel.json.`);
}

const rupees = (n) => (n == null ? 'no price' : 'Rs ' + n.toLocaleString('en-IN'));
console.log(`\nLIVE (${live.length})`);
for (const t of live) console.log(`  ${t.regionLabel.padEnd(14)} ${t.title.padEnd(44)} ${rupees(t.fromPrice).padEnd(14)} ${t.firstDate} to ${t.lastDate}  /group-tours/${t.slug}/`);
console.log(`\nDRAFT, built but not published (${tours.length - live.length})`);
for (const t of tours.filter((x) => x.status !== 'live')) console.log(`  ${t.regionLabel.padEnd(14)} ${t.title.padEnd(52)} ${t.draftReason}`);
if (unnamed.length) {
  console.log(`\nNEEDS A NAME in data/fixed-departures.config.json (${unnamed.length})`);
  for (const u of unnamed) console.log(`  ${u}`);
}
console.log(`\nSKIPPED (${skipped.length})`);
for (const s of skipped) console.log(`  ${s}`);
console.log(`\nWrote data/fixed-departures.json (${Math.round(json.length / 1024)} KB), ERP read at ${syncedAt}.`);
