'use client';

import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { site } from '@/lib/site';
import { MOBILE, PHONE_MAX_LENGTH, normalisePhone } from '@/lib/submit-enquiry';
import { submitPartner } from '@/lib/submit-partner';
import { track } from '@/lib/track';
import { helpsPlanOptions, heardAboutOptions } from '@/lib/franchise';

/**
 * Digital Franchise enquiry. Posts to the CRM's partner intake, which is a
 * separate endpoint from the trip-lead intake on purpose: a Lead requires a
 * destination, nights and a travel date, so a partnership enquiry filed as one
 * would land in the sales pipeline as a malformed trip.
 *
 * Unlike the trip enquiry form this one does not open WhatsApp. A partner
 * enquiry is registered on the CRM and the team calls back, so there is no
 * chat to hand off to and no message for the visitor to remember to send.
 * The CRM post is therefore the only path, and the confirmation below says
 * plainly when it did not work rather than promising a callback regardless.
 */
export function FranchiseForm() {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('');
  const [work, setWork] = useState('');
  const [helpsPlan, setHelpsPlan] = useState(helpsPlanOptions[0]);
  const [heard, setHeard] = useState(heardAboutOptions[0]);
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  // Whether the CRM actually took it, which decides what we may promise.
  const [saved, setSaved] = useState(false);

  // The confirmation replaces the form; focus follows it so it is not lost.
  const doneRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (submitted) doneRef.current?.focus();
  }, [submitted]);

  function validate(): Record<string, string> {
    const found: Record<string, string> = {};
    if (!name.trim()) found.name = 'Please tell us your name.';
    if (!MOBILE.test(normalisePhone(phone))) {
      found.phone = 'Enter a 10 digit mobile number starting with 6, 7, 8 or 9.';
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      found.email = 'That email address does not look right.';
    }
    return found;
  }

  /** The fields that can carry an error, in the order the form shows them. */
  const CHECKED = ['name', 'phone', 'email'];

  /**
   * Takes the visitor, and a screen reader, to the first field to fix. The
   * button sits far below the fields, so without this the errors appear out of
   * sight and the button seems to do nothing.
   */
  function focusFirst(found: Record<string, string>) {
    const field = CHECKED.find((k) => found[k]);
    if (field) document.getElementById(`fr-${field}`)?.focus();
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

    setPending(true);
    const result = await submitPartner({
      name,
      phone: normalisePhone(phone),
      email,
      city,
      occupation: work,
      helpsPlanHolidays: helpsPlan,
      heardAboutUs: heard,
      message,
    });
    setPending(false);

    // Only a complaint about a field the visitor can see and fix keeps them on
    // the form; any other is a failure to save, said plainly below.
    if (!result.ok && result.fieldErrors) {
      const shown = Object.fromEntries(Object.entries(result.fieldErrors).filter(([k]) => CHECKED.includes(k)));
      if (Object.keys(shown).length > 0) {
        setErrors(shown);
        focusFirst(shown);
        return;
      }
    }

    setSaved(result.ok);
    if (result.ok) track('franchise_submit');
    setSubmitted(true);
  }

  if (submitted) {
    // The CRM is the only path now, so the failure case has to be honest and
    // has to leave the visitor somewhere to go.
    return (
      <div
        role="status"
        className="form-done"
        ref={doneRef}
        tabIndex={-1}
        aria-labelledby="fr-done"
        style={{ fontSize: '1.05rem' }}
      >
        {saved ? (
          <p id="fr-done">
            Got it. An IRL representative will contact you to walk you through the model, the support you get and how
            to start.
          </p>
        ) : (
          <p id="fr-done">
            Something went wrong at our end and your details were not saved. Please call us on{' '}
            <a href={site.phoneLink}>{site.phoneDisplay}</a> and we will take it from there.
          </p>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <div className="field">
        <label htmlFor="fr-name">Full name</label>
        <input
          id="fr-name"
          type="text"
          required
          maxLength={120}
          autoComplete="name"
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={errors.name ? 'fr-name-err' : undefined}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        {errors.name ? (
          <span className="field-error" id="fr-name-err">
            {errors.name}
          </span>
        ) : null}
      </div>

      <div className="field">
        <label htmlFor="fr-phone">Mobile number</label>
        <input
          id="fr-phone"
          type="tel"
          required
          inputMode="tel"
          maxLength={PHONE_MAX_LENGTH}
          placeholder="10 digit number"
          autoComplete="tel-national"
          aria-invalid={errors.phone ? true : undefined}
          aria-describedby={errors.phone ? 'fr-phone-err' : undefined}
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
        {errors.phone ? (
          <span className="field-error" id="fr-phone-err">
            {errors.phone}
          </span>
        ) : null}
      </div>

      <div className="field">
        <label htmlFor="fr-email">Email address</label>
        <input
          id="fr-email"
          type="email"
          autoComplete="email"
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={errors.email ? 'fr-email-err' : undefined}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        {errors.email ? (
          <span className="field-error" id="fr-email-err">
            {errors.email}
          </span>
        ) : null}
      </div>

      <div className="field-pair">
        <div className="field">
          <label htmlFor="fr-city">City</label>
          <input
            id="fr-city"
            type="text"
            maxLength={80}
            autoComplete="address-level2"
            value={city}
            onChange={(e) => setCity(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="fr-work">Profession or business</label>
          <input id="fr-work" type="text" maxLength={120} value={work} onChange={(e) => setWork(e.target.value)} />
        </div>
      </div>

      <div className="field">
        <label htmlFor="fr-helps">Do you currently help people plan holidays?</label>
        <select id="fr-helps" value={helpsPlan} onChange={(e) => setHelpsPlan(e.target.value)}>
          {helpsPlanOptions.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor="fr-heard">How did you hear about IRL?</label>
        <select id="fr-heard" value={heard} onChange={(e) => setHeard(e.target.value)}>
          {heardAboutOptions.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor="fr-message">Anything you would like to know?</label>
        <textarea id="fr-message" rows={4} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} />
      </div>

      <button
        type="submit"
        className="btn btn-leaf"
        style={{ width: '100%', justifyContent: 'center' }}
        disabled={pending}
      >
        {pending ? 'Sending...' : 'I am interested. Tell me more.'}
      </button>

      <p className="hint" style={{ marginTop: '0.9rem' }}>
        By sending this, you agree to be contacted by the IRL team about the Digital Franchise opportunity.
      </p>
    </form>
  );
}
