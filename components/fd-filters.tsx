'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

type Opt = { key: string; label: string; count?: number };
type Band = Opt & { min: number; max: number };

/**
 * Filters for /group-tours/: destination, month, length and budget.
 *
 * The tour cards are rendered on the server, grouped by region, so the page is
 * complete without JavaScript. This component only shows and hides them: each
 * card carries data-fd-* attributes (see GroupTourCard's `filterable`), and a
 * region section hides when none of its cards is left. The choice is kept in
 * the address (?region=japan&month=2027-03&nights=6-8&budget=2-5), so a link or
 * an ad can open the page already filtered.
 */
export function FdFilters({
  regions,
  months,
  nights,
  budgets,
  total,
}: {
  regions: Opt[];
  months: Opt[];
  nights: Band[];
  budgets: Band[];
  total: number;
}) {
  const [region, setRegion] = useState('');
  const [month, setMonth] = useState('');
  const [night, setNight] = useState('');
  const [budget, setBudget] = useState('');
  const [shown, setShown] = useState(total);
  const [ready, setReady] = useState(false);

  // Read the address once. An old "#japan" link still works as a region filter.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const pick = (key: string, list: Opt[]) => {
      const v = q.get(key) ?? '';
      return list.some((o) => o.key === v) ? v : '';
    };
    const hash = window.location.hash.slice(1);
    setRegion(pick('region', regions) || (regions.some((r) => r.key === hash) ? hash : ''));
    setMonth(pick('month', months));
    setNight(pick('nights', nights));
    setBudget(pick('budget', budgets));
    setReady(true);
  }, [regions, months, nights, budgets]);

  useEffect(() => {
    if (!ready) return;
    const nb = nights.find((b) => b.key === night);
    const bb = budgets.find((b) => b.key === budget);
    let count = 0;
    document.querySelectorAll<HTMLElement>('[data-fd-card]').forEach((el) => {
      const d = el.dataset;
      const n = Number(d.fdNights);
      const price = d.fdPrice ? Number(d.fdPrice) : null;
      const ok =
        (!region || d.fdRegion === region) &&
        (!month || (d.fdMonths ?? '').split(' ').includes(month)) &&
        (!nb || (n >= nb.min && n <= nb.max)) &&
        (!bb || (price != null && price >= bb.min && price < bb.max));
      el.hidden = !ok;
      if (ok) count++;
    });
    document.querySelectorAll<HTMLElement>('[data-fd-section]').forEach((sec) => {
      sec.hidden = !sec.querySelector('[data-fd-card]:not([hidden])');
    });
    setShown(count);

    const q = new URLSearchParams(window.location.search);
    const put = (key: string, value: string) => (value ? q.set(key, value) : q.delete(key));
    put('region', region);
    put('month', month);
    put('nights', night);
    put('budget', budget);
    const qs = q.toString();
    window.history.replaceState(null, '', qs ? `?${qs}` : window.location.pathname);
  }, [ready, region, month, night, budget, nights, budgets]);

  const clear = () => {
    setRegion('');
    setMonth('');
    setNight('');
    setBudget('');
  };
  const filtered = region || month || night || budget;

  return (
    <div className="fd-filters">
      <div className="fd-filter-regions" role="group" aria-label="Destination">
        <button type="button" className="fd-chip" aria-pressed={!region} onClick={() => setRegion('')}>
          All <span className="fd-chip-n">{total}</span>
        </button>
        {regions.map((r) => (
          <button
            key={r.key}
            type="button"
            className="fd-chip"
            aria-pressed={region === r.key}
            onClick={() => setRegion(region === r.key ? '' : r.key)}
          >
            {r.label} <span className="fd-chip-n">{r.count}</span>
          </button>
        ))}
      </div>

      <div className="fd-filter-selects">
        <label className="fd-select">
          <span className="fd-select-label">Month</span>
          <select value={month} onChange={(e) => setMonth(e.target.value)}>
            <option value="">Any month</option>
            {months.map((m) => (
              <option key={m.key} value={m.key}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
        <label className="fd-select">
          <span className="fd-select-label">Length</span>
          <select value={night} onChange={(e) => setNight(e.target.value)}>
            <option value="">Any length</option>
            {nights.map((b) => (
              <option key={b.key} value={b.key}>
                {b.label}
              </option>
            ))}
          </select>
        </label>
        <label className="fd-select">
          <span className="fd-select-label">Budget</span>
          <select value={budget} onChange={(e) => setBudget(e.target.value)}>
            <option value="">Any budget</option>
            {budgets.map((b) => (
              <option key={b.key} value={b.key}>
                {b.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <p className="fd-filter-count hand" aria-live="polite">
        {filtered ? `Showing ${shown} of ${total} tours` : `${total} tours`}
        {filtered ? (
          <button type="button" className="fd-clear" onClick={clear}>
            Clear filters
          </button>
        ) : null}
      </p>

      {ready && shown === 0 ? (
        <div className="note fd-empty">
          <p>No group tour matches all of these. Clear a filter, or tell us your dates and we plan a private trip.</p>
          <div className="fd-empty-actions">
            <button type="button" className="btn btn-ghost fd-empty-clear" onClick={clear}>
              Clear Filters
            </button>
            <Link className="btn btn-leaf" href="/plan-my-trip/">
              Plan My Own Trip
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
