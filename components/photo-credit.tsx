import credits from '@/public/photos/credits.json';

/* Photo credits. Some placeholder photos come from Wikimedia Commons under
   Creative Commons licences that require attribution: the author, the licence
   and a link back. public/photos/credits.json holds those three facts for each
   such photo, copied from the Commons file page. Unsplash photos need no
   credit, so they carry no author and get no line. */

type CreditEntry = {
  source: string;
  url: string;
  author?: string;
  licence?: string;
  licenceUrl?: string;
};

export type PhotoCredit = Required<CreditEntry> & { key: string };

const entries = credits as Record<string, CreditEntry>;

function complete(key: string, c: CreditEntry | undefined): PhotoCredit | null {
  return c && c.author && c.licence && c.licenceUrl ? { key, ...(c as Required<CreditEntry>) } : null;
}

/** The credit a photo under /photos/ needs, or null when it needs none. */
export function creditFor(photo: string): PhotoCredit | null {
  const key = photo.replace(/^.*\//, '').replace(/(-640)?\.jpg$/, '');
  return complete(key, entries[key]);
}

/** Every photo that needs a credit, in the order credits.json lists them. */
export function creditedPhotos(): PhotoCredit[] {
  return Object.entries(entries)
    .map(([key, c]) => complete(key, c))
    .filter((c): c is PhotoCredit => c !== null);
}

/** Photos that need no credit (Unsplash), by key. */
export function uncreditedPhotoKeys(): string[] {
  return Object.entries(entries)
    .filter(([key, c]) => complete(key, c) === null)
    .map(([key]) => key);
}

/**
 * One credit, in the ticket voice: "Photo: Fulvio Spada, CC BY-SA 2.0, via
 * Wikimedia Commons". The licence links to its deed, the source to the file
 * page. `subject` names the photo when the line does not sit under it.
 */
export function CreditLine({
  credit,
  subject,
  className = 'photo-credit hand',
}: {
  credit: PhotoCredit;
  subject?: string;
  className?: string;
}) {
  return (
    <p className={className}>
      {subject ? `${subject} photo` : 'Photo'}: {credit.author},{' '}
      <a href={credit.licenceUrl} target="_blank" rel="license noopener noreferrer">
        {credit.licence}
      </a>
      , via{' '}
      <a href={credit.url} target="_blank" rel="noopener noreferrer">
        {credit.source}
      </a>
    </p>
  );
}
