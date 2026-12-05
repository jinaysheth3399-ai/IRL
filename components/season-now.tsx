'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

type Season = {
  months: string;
  monthNumbers: number[];
  text: string;
  slugs: string[];
};

// Highlights the season block that matches the visitor's current month.
export function SeasonNow({ seasons }: { seasons: Season[] }) {
  const [month, setMonth] = useState<number | null>(null);

  useEffect(() => {
    setMonth(new Date().getMonth() + 1);
  }, []);

  return (
    // Four seasons sit as a 2 by 2 block; three would leave an orphan.
    <div className={seasons.length % 2 === 0 ? 'grid-2' : 'grid-3'}>
      {seasons.map((s, i) => {
        const current = month !== null && s.monthNumbers.includes(month);
        return (
          <div
            key={s.months}
            className="note"
            style={{
              transform: `rotate(${[-0.7, 0.5, -0.4, 0.6][i % 4]}deg)`,
              outline: current ? '3px solid var(--lime)' : 'none',
              outlineOffset: '3px',
            }}
          >
            <i className="tape" aria-hidden="true" />
            {current ? <span className="stamp">Now boarding</span> : null}
            <h3 style={{ margin: '0.25rem 0 0.5rem' }}>{s.months}</h3>
            <p>{s.text}</p>
            {/* A list of real tap targets (44px tall), not words in a sentence. */}
            <ul className="season-links" aria-label={`Trips for ${s.months}`}>
              {s.slugs.map((slug) => (
                <li key={slug}>
                  <Link href={`/trips/${slug}/`}>
                    {slug
                      .split('-')
                      .map((w) => w[0].toUpperCase() + w.slice(1))
                      .join(' ')}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
