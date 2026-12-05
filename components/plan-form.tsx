import { EnquiryForm } from '@/components/enquiry-form';
import { site, waLink, defaultWaMessage } from '@/lib/site';
import { fdBasis, groupTours } from '@/lib/fixed-departures';

/**
 * Each group tour's price basis by the name the enquiry form uses, so a fare
 * carried in from a tour's date link shows on the form with its basis. Built
 * here, on the server, so the tour data itself never ships to the browser.
 */
export function groupTourBases(): Record<string, string> {
  return Object.fromEntries(groupTours.map((t) => [t.label, fdBasis(t)]));
}

/**
 * Without script the enquiry form cannot send: it would reload the page and
 * drop what the visitor typed. So without script the form is hidden and this
 * line points to WhatsApp and the phone instead. Goes in the form's card.
 */
export function NoScriptNote() {
  return (
    <noscript>
      <style>{`form.enquiry-form{display:none!important}`}</style>
      <p className="form-noscript">
        This form needs JavaScript to send. <a href={waLink(defaultWaMessage)}>Send us your trip on WhatsApp</a> or
        call <a href={site.phoneLink}>{site.phoneDisplay}</a>.
      </p>
    </noscript>
  );
}

// The Plan My Trip page's framing around the shared enquiry form. Its place in
// the page's split hero comes from .plan-form-card in app/styles/pages.css.
export function PlanForm() {
  return (
    <div className="note plan-form-card">
      <i className="tape" aria-hidden="true" />
      {/* The page's h1 is the ask; this names the form for the page outline. */}
      <h2 className="sr-only">Your trip details</h2>
      <NoScriptNote />
      <EnquiryForm source="plan-my-trip" bases={groupTourBases()} />
    </div>
  );
}
