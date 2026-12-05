import { EnquiryForm } from '@/components/enquiry-form';

// The Plan My Trip page's framing around the shared enquiry form. Its place in
// the page's split hero comes from .plan-form-card in app/styles/pages.css.
export function PlanForm() {
  return (
    <div className="note plan-form-card">
      <i className="tape" aria-hidden="true" />
      <EnquiryForm source="plan-my-trip" />
    </div>
  );
}
