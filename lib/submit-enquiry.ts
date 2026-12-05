// Posts a website enquiry to the CRM's lead-intake API.
//
// This site is a static export, so the call is made from the browser. Both env
// vars are NEXT_PUBLIC and therefore compiled into the bundle: the secret is an
// identifier the CRM uses to recognise us, not a credential. The CRM does the
// real gatekeeping with an origin check and rate limiting.

import { pageUrlWithSource } from '@/lib/track';

export type EnquiryValues = {
  name?: string;
  whatsapp: string;
  destination?: string; // empty means undecided
  datesNotFixed: boolean; // true when the visitor picked "Dates not fixed"
  date?: string; // YYYY-MM-DD, only meaningful when datesNotFixed is false
  nights?: number;
  travellers?: number;
  /** Anything else known about the request, such as the group tour plan and the
   *  price the visitor saw. The CRM files it as "Message:" on the lead. */
  message?: string;
};

export type EnquiryResult =
  | { ok: true; deduped: boolean; code?: string }
  | { ok: false; fieldErrors?: Record<string, string>; message?: string };

const ENDPOINT = process.env.NEXT_PUBLIC_CRM_INTAKE_URL;
const SECRET = process.env.NEXT_PUBLIC_INTAKE_SECRET;

/**
 * A mobile number as people paste or type it, cut down to the 10 digits the
 * CRM wants: "+91 98765 43210", "098765-43210" and "0091 9876543210" all become
 * "9876543210". Anything else comes back as its digits, for the form to reject.
 */
export function normalisePhone(raw: string): string {
  const d = (raw || '').replace(/\D/g, '');
  if (d.length === 14 && d.startsWith('0091')) return d.slice(4);
  if (d.length === 12 && d.startsWith('91')) return d.slice(2);
  if (d.length === 11 && d.startsWith('0')) return d.slice(1);
  return d;
}

/** The CRM's own rule for an Indian mobile number, after normalisePhone. */
export const MOBILE = /^[6-9]\d{9}$/;

/** Room for a country code, spaces and dashes around the 10 digits. */
export const PHONE_MAX_LENGTH = 20;

export async function submitEnquiry(
  v: EnquiryValues,
  form: 'plan-my-trip' | 'contact',
): Promise<EnquiryResult> {
  // Not configured (local dev without env vars): report success so the form's
  // WhatsApp handoff is never blocked by our own missing configuration.
  if (!ENDPOINT || !SECRET) return { ok: true, deduped: false };

  let res: Response;
  try {
    res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-intake-secret': SECRET,
      },
      body: JSON.stringify({
        form,
        name: v.name?.trim() ?? '',
        phone: normalisePhone(v.whatsapp),
        destination: v.destination?.trim() || 'Not sure, suggest me',
        flexibleDates: v.datesNotFixed === true,
        travelDate: v.datesNotFixed ? null : (v.date ?? null),
        nights: v.nights ?? null,
        pax: v.travellers ?? null,
        // Optional; the CRM caps it at 5000 characters. Left out when empty.
        message: v.message?.trim().slice(0, 5000) || undefined,
        // The page, with the visit's ad tags put back on (see lib/track.ts).
        pageUrl: typeof window !== 'undefined' ? pageUrlWithSource() : null,
        submittedAt: new Date().toISOString(),
      }),
    });
  } catch {
    // Offline, DNS, CORS. The WhatsApp message still carries the enquiry.
    return { ok: false, message: 'We could not save your details automatically.' };
  }

  let data: { deduped?: boolean; code?: string; errors?: Record<string, string>; error?: string } | null = null;
  try {
    data = await res.json();
  } catch {
    // Empty or non-JSON body; fall through to the status checks.
  }

  if (res.ok) return { ok: true, deduped: !!data?.deduped, code: data?.code };
  if (res.status === 400) return { ok: false, fieldErrors: data?.errors ?? {} };
  if (res.status === 429) return { ok: false, message: 'Too many requests. Please try again in a little while.' };
  // 401 means our secret is wrong: a configuration fault, never the visitor's.
  return { ok: false, message: 'We could not save your details automatically.' };
}
