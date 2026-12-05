import type { ReactNode } from 'react';

/**
 * One plan card at a time, picked from a row of plan options above it.
 *
 * Built on native radio buttons, so it needs no script: the browser handles
 * arrow keys, the screen reader says "Saver, radio button, 1 of 4", and a
 * visitor without JavaScript can still switch plans. Each panel follows its
 * input in the DOM order the CSS sibling rules expect (app/styles/group-tours.css,
 * up to six plans): inputs first, then the option labels, then the panels.
 *
 * Server component on purpose: the panels hold every date link and are
 * rendered once at build time.
 */
export function PlanSwitch({
  plans,
  children,
}: {
  /** price: "Rs 53,999", or null for a plan priced on request. */
  plans: { name: string; price: string | null }[];
  children: ReactNode[];
}) {
  return (
    <fieldset className="fd-switch">
      <legend className="sr-only">Choose a plan</legend>
      {plans.map((p, i) => (
        <input
          key={p.name}
          className="fd-switch-input"
          type="radio"
          name="fd-plan"
          id={`fd-plan-${i}`}
          defaultChecked={i === 0}
        />
      ))}
      {/* The label is the radio's name: "Saver, From Rs 53,999". */}
      <div className="fd-switch-bar">
        {plans.map((p, i) => (
          <label key={p.name} className="fd-switch-opt" htmlFor={`fd-plan-${i}`}>
            <span className="fd-switch-name">{p.name}</span>
            <span className="fd-switch-from hand">
              {/* The amount never leaves its currency: a narrow option wraps after "From". */}
              {p.price ? (
                <>
                  From <span className="fd-switch-amt">{p.price}</span>
                </>
              ) : (
                'Price on request'
              )}
            </span>
          </label>
        ))}
      </div>
      <div className="fd-switch-panels">{children}</div>
    </fieldset>
  );
}
