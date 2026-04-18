import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import SearchBar from '../../components/SearchBar';
import CategoryChipRail from '../../components/CategoryChipRail';
import EmptyState from '../../components/EmptyState';
import { FAQ_CATEGORIES } from './faqData';
import './Help.scss';

interface MatchedEntry {
  q: string;
  a: string;
  category: string;
  categoryKey: string;
}

/**
 * Highlight occurrences of `query` inside `text` by wrapping them in <mark>.
 * Case-insensitive and guards against regex metacharacters.
 */
function highlight(text: string, query: string): React.ReactNode {
  if (!query) return text;
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
  return parts.map((p, i) =>
    p.toLowerCase() === query.toLowerCase()
      ? <mark key={i} className="help__hl">{p}</mark>
      : <span key={i}>{p}</span>,
  );
}

/**
 * Help Center — BC.Game-style search + category FAQ surface.
 *
 * - Hero with debounced search (SearchBar component).
 * - Horizontal CategoryChipRail with all 8 categories + "All" meta.
 * - Accordion FAQ list filtered by active category OR search query.
 * - Search matches across every category and highlights the term.
 * - Footer CTA to /support when users still need human help.
 */
export default function Help(): JSX.Element {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>(FAQ_CATEGORIES[0].key);

  // Search mode: when the user types, we flatten all FAQs and filter by match.
  const searchResults = useMemo<MatchedEntry[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const hits: MatchedEntry[] = [];
    for (const cat of FAQ_CATEGORIES) {
      for (const it of cat.items) {
        if (it.q.toLowerCase().includes(q) || it.a.toLowerCase().includes(q)) {
          hits.push({ q: it.q, a: it.a, category: cat.label, categoryKey: cat.key });
        }
      }
    }
    return hits;
  }, [query]);

  const isSearching = query.trim().length > 0;
  const activeCat = FAQ_CATEGORIES.find(c => c.key === activeCategory) ?? FAQ_CATEGORIES[0];

  // Chip count badges help users see how many FAQs live in each category.
  const chips = FAQ_CATEGORIES.map(c => ({
    key: c.key,
    label: c.label,
    icon: c.icon,
    count: c.items.length,
  }));

  return (
    <div className="help">
      <header className="help__hero">
        <h1 className="help__title">How can we help?</h1>
        <p className="help__sub">
          Search our knowledge base or browse by category. Most questions are answered in seconds.
        </p>
        <SearchBar
          value={query}
          onChange={setQuery}
          placeholder="Search e.g. withdrawal, KYC, bonus..."
          ariaLabel="Search help articles"
        />
      </header>

      {!isSearching && (
        <div className="help__chips">
          <CategoryChipRail
            categories={chips}
            activeKey={activeCategory}
            onChange={setActiveCategory}
          />
        </div>
      )}

      <main className="help__main">
        {isSearching ? (
          searchResults.length === 0 ? (
            <EmptyState
              glyph="🔍"
              title="No matches found"
              subtitle={`We couldn't find answers matching "${query}". Try a different keyword or contact support.`}
              cta={{ label: 'Contact Support', onClick: () => navigate('/support') }}
            />
          ) : (
            <section className="help__results">
              <h2 className="help__section-h">
                {searchResults.length} result{searchResults.length === 1 ? '' : 's'} for "{query}"
              </h2>
              <ul className="help__result-list">
                {searchResults.map((r, i) => (
                  <li key={`${r.categoryKey}-${i}`} className="help__result">
                    <span className="help__result-cat">{r.category}</span>
                    <h3 className="help__result-q">{highlight(r.q, query)}</h3>
                    <p className="help__result-a">{highlight(r.a, query)}</p>
                  </li>
                ))}
              </ul>
            </section>
          )
        ) : (
          <section className="help__category">
            <h2 className="help__section-h">
              <span aria-hidden className="help__section-icon">{activeCat.icon}</span>
              {activeCat.label}
              <span className="help__section-count">{activeCat.items.length} articles</span>
            </h2>
            <ul className="help__accordion">
              {activeCat.items.map((it, i) => (
                <AccordionItem key={i} q={it.q} a={it.a} defaultOpen={i === 0} />
              ))}
            </ul>
          </section>
        )}
      </main>

      <footer className="help__footer">
        <div className="help__cta-card">
          <div className="help__cta-copy">
            <strong>Still need help?</strong>
            <span>Our support team replies within 2 hours, 24/7.</span>
          </div>
          <button type="button" className="help__cta-btn" onClick={() => navigate('/support')}>
            Contact Support
          </button>
        </div>
      </footer>
    </div>
  );
}

interface ItemProps { q: string; a: string; defaultOpen?: boolean }

/**
 * Inline accordion item — local state, pure CSS caret rotation.
 * We inline it instead of using FaqCollapsible so the first article can be
 * pre-opened without fighting FaqCollapsible's internal "first open" state
 * when the user switches categories.
 */
function AccordionItem({ q, a, defaultOpen }: ItemProps): JSX.Element {
  const [open, setOpen] = useState(Boolean(defaultOpen));
  return (
    <li className={`help__acc${open ? ' help__acc--open' : ''}`}>
      <button
        type="button"
        className="help__acc-q"
        aria-expanded={open}
        onClick={() => setOpen(o => !o)}
      >
        <span>{q}</span>
        <span className="help__acc-caret" aria-hidden />
      </button>
      <div className="help__acc-a" role="region" aria-hidden={!open}>
        <p>{a}</p>
      </div>
    </li>
  );
}
