import React, { useState } from 'react';
import './FaqCollapsible.scss';

export interface FaqItem {
  q: string;
  a: string;
}

export interface FaqCollapsibleProps {
  items: FaqItem[];
  title?: string;
}

/**
 * Accordion-style FAQ. Expanded state is local and resets per-mount.
 *
 * The caret is a pure CSS triangle so we don't need another icon import.
 */
export const FaqCollapsible: React.FC<FaqCollapsibleProps> = ({ items, title }) => {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section className="faq-coll">
      {title && <h3 className="faq-coll__heading">{title}</h3>}
      <ul className="faq-coll__list">
        {items.map((it, i) => {
          const isOpen = open === i;
          return (
            <li key={i} className={`faq-coll__item${isOpen ? ' is-open' : ''}`}>
              <button
                type="button"
                className="faq-coll__q"
                onClick={() => setOpen(isOpen ? null : i)}
                aria-expanded={isOpen}
              >
                <span className="faq-coll__q-text">{it.q}</span>
                <span className="faq-coll__caret" aria-hidden />
              </button>
              <div className="faq-coll__a" role="region" aria-hidden={!isOpen}>
                <p>{it.a}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

export default FaqCollapsible;
