'use client';

import { useEffect, useRef, useState } from 'react';
import type { FormEvent, MouseEvent } from 'react';
import Link from 'next/link';
import { waLink } from '@/lib/site';
import { destinations } from '@/lib/destinations';
import { MOBILE, PHONE_MAX_LENGTH, normalisePhone, submitEnquiry } from '@/lib/submit-enquiry';
import { track } from '@/lib/track';
// Titles only (a few hundred bytes). The full group tour data stays server-side.
import groupTourNames from '@/data/fixed-departure-names.json';

const NOT_SURE = 'Not sure, suggest me';

const indiaDestinations = destinations.filter((d) => d.region === 'india');
const worldDestinations = destinations.filter((d) => d.region === 'world');

/** Today in the visitor's own timezone. toISOString would give UTC, which is a
 *  day behind IST late at night and would let a past date through. */
function localToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Browsers only open the date picker from its small indicator icon, which is a
 * poor target on a phone. This opens it from anywhere in the field. showPicker
 * throws unless it is a genuine user gesture, and older browsers lack it
 * entirely, so failure just leaves the normal typing behaviour intact.
 */
function openPicker(e: MouseEvent<HTMLInputElement>) {
  const el = e.currentTarget;
  if (typeof el.showPicker !== 'function') return;
  try {
    el.showPicker();
  } catch {
    // Not user-activated, or unsupported: the field still works by typing.
  }
}

// The CRM and the rest of the site both speak DD/MM/YYYY.
function formatDate(value: string): string {
  const [y, m, d] = value.split('-');
  return y && m && d ? `${d}/${m}/${y}` : value;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2027-01-05" becomes "5 Jan 2027". */
function dayMonthYear(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** 264999 becomes "2,64,999": Indian grouping, without leaning on the browser's locale data. */
function inr(n: number): string {
  const s = String(Math.round(n));
  if (s.length <= 3) return s;
  return `${s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${s.slice(-3)}`;
}

/**
 * What a group tour date chip says the visitor tapped: the plan, the date and
 * the price shown for it, with the basis that price is on ("twin sharing,
 * flights from Mumbai included"), as the tour page states it.
 */
export type TourPick = { plan?: string; date?: string; price?: number; basis?: string };

/** Every group tour fare is per person on twin sharing; used when the tour's own basis is not at hand. */
const BASIS_FALLBACK = 'twin sharing';

/** A whole number from min to max, or null when the text is not one. */
function wholeIn(text: string, min: number, max: number): number | null {
  const n = Number(text.trim());
  return text.trim() !== '' && Number.isInteger(n) && n >= min && n <= max ? n : null;
}

/**
 * Reads an enquiry link's query (see enquiryHref on the group tour page). Every
 * value is checked, because the address can be edited by hand: a date must be
 * real and not passed, and a price only counts alongside its date.
 */
export function readEnquiryQuery(q: URLSearchParams): TourPick & { destination?: string; nights?: number } {
  const destination = q.get('destination')?.trim() || undefined;
  const n = Number(q.get('nights'));
  const nights = Number.isInteger(n) && n >= 1 && n <= 60 ? n : undefined;
  const rawPlan = q.get('plan')?.trim() ?? '';
  const plan = /^[\p{L}\p{N} &+']{1,40}$/u.test(rawPlan) ? rawPlan : undefined;
  const rawDate = q.get('date') ?? '';
  const date = /^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/.test(rawDate) && rawDate >= localToday() ? rawDate : undefined;
  const p = Number(q.get('price'));
  const price = date && Number.isInteger(p) && p > 0 && p < 1e8 ? p : undefined;
  return { destination, nights, plan, date, price };
}

/** The pieces of the ticket line, only those that are known. */
function ticketWhen(p: TourPick): string {
  return [p.plan ? `${p.plan} plan` : '', p.date ? dayMonthYear(p.date) : ''].filter(Boolean).join(' · ');
}

/**
 * "Saver plan · 5 Jan 2027 / Rs 63,999 per person / twin sharing, flights from
 * Mumbai included" in the ticket voice, so the visitor sees the departure they
 * tapped and what the fare covers. A price never shows without its basis.
 * Nothing at all when nothing is known.
 */
export function TicketLine({ pick, className }: { pick: TourPick; className: string }) {
  const when = ticketWhen(pick);
  if (!when && !pick.price) return null;
  return (
    <p className={className}>
      {when ? <span>{when}</span> : null}
      {when && pick.price ? <span className="sr-only">, </span> : null}
      {pick.price ? <span className="ticket-fare">Rs {inr(pick.price)} per person</span> : null}
      {pick.price ? <span className="sr-only">, </span> : null}
      {pick.price ? <span className="ticket-basis">{pick.basis || BASIS_FALLBACK}</span> : null}
    </p>
  );
}

/**
 * "Plan: Saver. Price shown: Rs 63,999 per person for 5 Jan 2027, on twin
 * sharing, flights from Mumbai included." Only what is known; empty when nothing is.
 */
function pickNote(p: TourPick): string {
  return [
    p.plan ? `Plan: ${p.plan}.` : '',
    p.price
      ? `Price shown: Rs ${inr(p.price)} per person${p.date ? ` for ${dayMonthYear(p.date)}` : ''}, on ${p.basis || BASIS_FALLBACK}.`
      : '',
  ]
    .filter(Boolean)
    .join(' ');
}

/**
 * The one enquiry form. Plan My Trip and Contact both render this so the fields,
 * the WhatsApp message, and the CRM payload can never drift apart. `source` only
 * tags which page the lead came from. Each page supplies its own surrounding
 * paper note and heading.
 */
export function EnquiryForm({
  source,
  compact = false,
  preset,
  bases,
}: {
  source: 'plan-my-trip' | 'contact';
  /** The short version used in the price sheet: name, number, travellers. */
  compact?: boolean;
  /** What the visitor was looking at when they asked, so they are not asked again. */
  preset?: TourPick & { destination?: string; nights?: number; kind?: 'group' };
  /** The full form's price basis per group tour name, so a fare carried in the address shows with it. */
  bases?: Record<string, string>;
}) {
  // The plan, date and price a group tour link carried. The full form reads it
  // from the address once mounted; the sheet is handed it.
  const [pick, setPick] = useState<TourPick & { destination?: string }>(compact && preset ? preset : {});
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [destination, setDestination] = useState(NOT_SURE);
  const [dateMode, setDateMode] = useState<'flexible' | 'fixed'>('flexible');
  const [travelDate, setTravelDate] = useState('');
  const [nights, setNights] = useState('');
  const [pax, setPax] = useState('');

  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [deduped, setDeduped] = useState(false);

  // Once sent, the thank-you replaces the form. Focus goes to it, so a keyboard
  // or screen reader user lands on the confirmation instead of the page top.
  const doneRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (submitted) doneRef.current?.focus();
  }, [submitted]);

  // Set after mount: the build-time date would not match the visitor's today.
  const [today, setToday] = useState('');
  useEffect(() => {
    setToday(localToday());

    if (compact) {
      if (preset?.destination) setDestination(preset.destination);
      if (preset?.date && preset.date >= localToday()) {
        setDateMode('fixed');
        setTravelDate(preset.date);
      }
      if (preset?.nights) setNights(String(preset.nights));
      return;
    }

    // Arriving from a destination page ("Get My Kashmir Price") preselects it,
    // so nobody re-picks something they already chose. Read from the URL rather
    // than useSearchParams: this is a static export and the value is optional.
    const query = readEnquiryQuery(new URLSearchParams(window.location.search));
    const wanted = query.destination;
    if (wanted && (destinations.some((d) => d.name === wanted) || groupTourNames.includes(wanted))) {
      setDestination(wanted);
      // The plan and price only mean something next to the tour they came with,
      // and the price only with the basis that tour states for it.
      setPick({ destination: wanted, plan: query.plan, date: query.date, price: query.price, basis: bases?.[wanted] });
    }

    // A group tour page sends its departure date and length along, so tapping
    // "16 Dec" there does not mean typing 16 Dec again here.
    if (query.date) {
      setDateMode('fixed');
      setTravelDate(query.date);
    }
    if (query.nights) setNights(String(query.nights));
  }, []);

  // The sheet can open on a page that already holds the full form.
  const id = (field: string) => `${compact ? 'quick' : source}-${field}`;

  /**
   * Mirrors the CRM's own rules so a valid form never round-trips to a 400.
   * Travellers is required in both forms (the sheet asks for it as one of its
   * three details). Nights is optional, and checked only when filled in; the
   * sheet fills it from the page and does not show it.
   */
  function validate(): Record<string, string> {
    const found: Record<string, string> = {};
    if (!name.trim()) found.name = 'Please tell us your name.';
    if (!MOBILE.test(normalisePhone(phone))) {
      found.phone = 'Enter a 10 digit mobile number starting with 6, 7, 8 or 9.';
    }
    if (dateMode === 'fixed') {
      if (!travelDate) found.travelDate = 'Pick your travel date.';
      else if (travelDate < localToday()) found.travelDate = 'Please pick a date that has not passed.';
    }
    if (!compact && nights.trim() && wholeIn(nights, 1, 60) === null) {
      found.nights = 'Enter nights as a number from 1 to 60.';
    }
    if (!pax.trim()) found.pax = 'Tell us how many people are travelling.';
    else if (wholeIn(pax, 1, 50) === null) found.pax = 'Enter a number of travellers from 1 to 50.';
    return found;
  }

  /** Each checked field and the id its input carries, in the order the form shows them. */
  const FIELD_IDS: [string, string][] = [
    ['name', 'name'],
    ['phone', 'phone'],
    ['travelDate', 'date'],
    ['nights', 'nights'],
    ['pax', 'pax'],
  ];

  /** Takes the visitor (and a screen reader) to the first field that needs fixing,
   *  which in the scrolling sheet may be out of sight above the pinned button. */
  function focusFirst(found: Record<string, string>) {
    const field = FIELD_IDS.find(([k]) => found[k]);
    if (field) document.getElementById(id(field[1]))?.focus();
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;

    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) {
      focusFirst(found);
      return;
    }

    const fixed = dateMode === 'fixed';
    const when = fixed ? formatDate(travelDate) : 'Flexible';
    // The plan and price the visitor tapped, while they still describe this
    // request: same tour, and for the price, the same date.
    const stillPicked = compact || (!!pick.destination && pick.destination === destination);
    const sameDate = fixed && !!pick.date && pick.date === travelDate;
    const note = stillPicked
      ? pickNote({
          plan: pick.plan,
          date: sameDate ? pick.date : undefined,
          price: sameDate ? pick.price : undefined,
          basis: pick.basis,
        })
      : '';
    const seat = preset?.kind === 'group' || groupTourNames.includes(destination);
    // The 10 digits, however the visitor typed or pasted them.
    const mobile = normalisePhone(phone);
    // Only what the visitor actually filled in: the short form has no nights
    // field, and "Nights: ." reads like a broken message.
    const message = [
      seat ? 'Hi IRL, I want a seat on a group tour.' : 'Hi IRL, I want to plan a trip.',
      `Name: ${name}.`,
      `Destination: ${destination}.`,
      note,
      `Travel date: ${when}.`,
      nights.trim() ? `Nights: ${nights.trim()}.` : '',
      `Travellers: ${pax.trim()}.`,
      `My WhatsApp number: ${mobile}.`,
    ]
      .filter(Boolean)
      .join(' ');

    // Opened before awaiting anything: a popup blocked because the click's user
    // gesture expired mid-request would cost us the conversation, which matters
    // more than the CRM record.
    window.open(waLink(message), '_blank');

    setPending(true);
    const result = await submitEnquiry(
      {
        name,
        whatsapp: mobile,
        destination,
        datesNotFixed: !fixed,
        date: fixed ? travelDate : undefined,
        nights: Number(nights) || undefined,
        travellers: Number(pax) || undefined,
        message: note || undefined,
      },
      source,
    );
    setPending(false);

    // Only a complaint about a field the visitor can see and fix keeps them on
    // the form. One about a field this form does not show (the page address, a
    // date the short form fills in by itself) would leave them stuck with no
    // message, so it is treated like any other failure to save.
    if (!result.ok && result.fieldErrors) {
      const fixable = ['name', 'phone', 'pax', ...(compact ? [] : ['nights']), ...(fixed && !compact ? ['travelDate'] : [])];
      const shown = Object.fromEntries(Object.entries(result.fieldErrors).filter(([k]) => fixable.includes(k)));
      if (Object.keys(shown).length > 0) {
        setErrors(shown);
        focusFirst(shown);
        return;
      }
    }

    // WhatsApp is already open, so the enquiry has reached us either way. Any
    // remaining failure is ours to fix, not something to alarm the visitor with.
    setDeduped(result.ok ? result.deduped : false);
    setNotice(result.ok ? '' : (result.message ?? 'We could not save your details automatically.'));
    track('enquiry_submit', { destination, form: compact ? 'price-sheet' : source });
    setSubmitted(true);
  }

  if (submitted) {
    return (
      <div role="status" className="form-done" ref={doneRef} tabIndex={-1} aria-labelledby={id('done')}>
        <p id={id('done')} style={{ fontSize: '1.05rem' }}>
          {deduped
            ? 'We already have your enquiry. Our travel expert will message you on WhatsApp within 24 hours.'
            : 'Got it. Our travel expert will message you on WhatsApp within 24 hours.'}{' '}
          Meanwhile,{' '}
          <Link href="/reviews/" style={{ color: 'var(--kumkum-deep)', textDecorationColor: 'rgba(176, 44, 21, 0.5)' }}>
            see what our travellers say
          </Link>
          .
        </p>
        {notice ? (
          <p className="hint" style={{ marginTop: '0.6rem' }}>
            {notice} Sending the WhatsApp message still reaches us.
          </p>
        ) : null}
      </div>
    );
  }

  // .enquiry-form: the page's noscript note hides it, as it cannot send without script.
  return (
    <form className="enquiry-form" onSubmit={onSubmit} noValidate>
      {/* The sheet shows its own ticket line above its title. */}
      {!compact && pick.destination === destination ? (
        <TicketLine
          className="ticket-line form-ticket"
          pick={{
            plan: pick.plan,
            date: dateMode === 'fixed' && pick.date === travelDate ? pick.date : undefined,
            price: dateMode === 'fixed' && pick.date === travelDate ? pick.price : undefined,
            basis: pick.basis,
          }}
        />
      ) : null}

      <div className="field">
        <label htmlFor={id('name')}>Your name</label>
        <input
          id={id('name')}
          type="text"
          required
          maxLength={120}
          autoComplete="name"
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={errors.name ? id('name-err') : undefined}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        {errors.name ? (
          <span className="field-error" id={id('name-err')}>
            {errors.name}
          </span>
        ) : null}
      </div>

      <div className="field">
        <label htmlFor={id('phone')}>Your WhatsApp number</label>
        <input
          id={id('phone')}
          type="tel"
          required
          inputMode="tel"
          maxLength={PHONE_MAX_LENGTH}
          placeholder="10 digit number"
          autoComplete="tel-national"
          aria-invalid={errors.phone ? true : undefined}
          aria-describedby={errors.phone ? id('phone-err') : undefined}
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
        {errors.phone ? (
          <span className="field-error" id={id('phone-err')}>
            {errors.phone}
          </span>
        ) : null}
      </div>

      <div className="field" hidden={compact && !!preset?.destination}>
        <label htmlFor={id('destination')}>Where do you want to go?</label>
        <select id={id('destination')} value={destination} onChange={(e) => setDestination(e.target.value)}>
          <option>{NOT_SURE}</option>
          <optgroup label="India">
            {indiaDestinations.map((d) => (
              <option key={d.slug}>{d.name}</option>
            ))}
          </optgroup>
          <optgroup label="World">
            {worldDestinations.map((d) => (
              <option key={d.slug}>{d.name}</option>
            ))}
          </optgroup>
          {groupTourNames.length > 0 ? (
            <optgroup label="Group tours (fixed dates)">
              {groupTourNames.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </optgroup>
          ) : null}
        </select>
      </div>

      <fieldset className="field" style={{ border: 'none', padding: 0 }} hidden={compact}>
        <legend style={{ fontWeight: 700, color: 'var(--ink)', fontSize: '0.98rem', marginBottom: '0.4rem' }}>
          When do you want to travel?
        </legend>
        <div className="choice-row">
          <label className={`choice${dateMode === 'flexible' ? ' is-on' : ''}`}>
            <input
              type="radio"
              name={id('dateMode')}
              checked={dateMode === 'flexible'}
              onChange={() => setDateMode('flexible')}
            />
            Dates not fixed
          </label>
          <label className={`choice${dateMode === 'fixed' ? ' is-on' : ''}`}>
            <input
              type="radio"
              name={id('dateMode')}
              checked={dateMode === 'fixed'}
              onChange={() => setDateMode('fixed')}
            />
            I know my dates
          </label>
        </div>
      </fieldset>

      {/* The calendar only appears once there is a date to put in it. */}
      {dateMode === 'fixed' && !compact ? (
        <div className="field">
          <label htmlFor={id('date')}>Travel date</label>
          <input
            id={id('date')}
            type="date"
            required
            min={today || undefined}
            aria-invalid={errors.travelDate ? true : undefined}
            aria-describedby={errors.travelDate ? id('date-err') : undefined}
            value={travelDate}
            onChange={(e) => setTravelDate(e.target.value)}
            onClick={openPicker}
          />
          {errors.travelDate ? (
            <span className="field-error" id={id('date-err')}>
              {errors.travelDate}
            </span>
          ) : null}
        </div>
      ) : null}

      <div className="field-pair">
        {/* Optional: a visitor may not know yet. Checked only when filled in. */}
        <div className="field" hidden={compact}>
          <label htmlFor={id('nights')}>Nights</label>
          <input
            id={id('nights')}
            type="number"
            inputMode="numeric"
            min={1}
            max={60}
            step={1}
            placeholder="e.g. 5"
            aria-invalid={errors.nights ? true : undefined}
            aria-describedby={errors.nights ? id('nights-err') : undefined}
            value={nights}
            onChange={(e) => setNights(e.target.value)}
          />
          {errors.nights ? (
            <span className="field-error" id={id('nights-err')}>
              {errors.nights}
            </span>
          ) : null}
        </div>
        <div className="field">
          <label htmlFor={id('pax')}>Number of travellers</label>
          <input
            id={id('pax')}
            type="number"
            required
            inputMode="numeric"
            min={1}
            max={50}
            step={1}
            placeholder="e.g. 4"
            aria-invalid={errors.pax ? true : undefined}
            aria-describedby={errors.pax ? id('pax-err') : undefined}
            value={pax}
            onChange={(e) => setPax(e.target.value)}
          />
          {errors.pax ? (
            <span className="field-error" id={id('pax-err')}>
              {errors.pax}
            </span>
          ) : null}
        </div>
      </div>

      {/* In the sheet this row stays pinned to the bottom of the card while the
          fields scroll, so an open keyboard never hides the button. */}
      <div className="form-submit">
        <button
          type="submit"
          className="btn btn-wa"
          style={{ width: '100%', justifyContent: 'center' }}
          disabled={pending}
        >
          {pending
            ? 'Sending...'
            : !compact
              ? 'Send My Trip Request on WhatsApp'
              : preset?.kind === 'group'
                ? 'Hold My Seat on WhatsApp'
                : 'Get My Price on WhatsApp'}
        </button>
      </div>
    </form>
  );
}
