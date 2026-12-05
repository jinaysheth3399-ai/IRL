import type { Metadata } from 'next';
import Link from 'next/link';
import { PhotoPrint } from '@/components/ui';
import { CreditLine, creditedPhotos } from '@/components/photo-credit';
import { destinations } from '@/lib/destinations';
import { pageOpenGraph } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Photo credits',
  description: 'Who took the Creative Commons photos on this site, and the licence each one is shared under.',
  // Linked from the credit lines only; it is here for the licences, not for search.
  robots: { index: false, follow: true },
  openGraph: pageOpenGraph('/credits/'),
};

export default function CreditsPage() {
  const credits = creditedPhotos().map((c) => {
    const d = destinations.find((x) => x.photo === `/photos/${c.key}.jpg`);
    return { ...c, name: d?.name ?? c.key, slug: d?.slug };
  });

  return (
    <section className="section" style={{ paddingTop: 'clamp(2.5rem, 6vw, 4.5rem)' }}>
      <div className="container">
        <h1 className="h1-compact">Photo credits</h1>
        <p className="credits-lead">
          These photos were taken by other photographers and shared on Wikimedia Commons under Creative Commons
          licences. Each one names its author and links to its licence and its source.
        </p>
        <ul className="credits-grid">
          {credits.map((c) => (
            <li key={c.key}>
              <PhotoPrint
                src={`/photos/${c.key}-640.jpg`}
                alt={`A scene from ${c.name}`}
                ratio="4 / 3"
                sizes="(max-width: 640px) 100vw, 320px"
              />
              <h2 className="credits-name">
                {c.slug ? <Link href={`/trips/${c.slug}/`}>{c.name}</Link> : c.name}
              </h2>
              <CreditLine credit={c} />
            </li>
          ))}
        </ul>
        <h2 className="credits-name credits-other">Other photos</h2>
        <p className="credits-lead">
          The other India and World trip photos are from Unsplash, shared under the{' '}
          <a href="https://unsplash.com/license" target="_blank" rel="noopener noreferrer">
            Unsplash License
          </a>
          , which asks for no credit.
        </p>
      </div>
    </section>
  );
}
