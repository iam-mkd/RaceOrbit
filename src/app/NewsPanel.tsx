import { useEffect, useState } from 'react';
import { findCircuit } from '../data/circuits';
import { DEMO_NEWS } from '../data/demoNews';
import { featuredLocationForNews, holdFeatured } from '../state/featuredSession';
import { useLayout } from '../widgets/layoutStore';
import { WidgetFrame } from '../widgets/WidgetFrame';

const COMPACT_ITEMS = 2;

/**
 * Fictional headlines, labelled as such. No timers. Opening a post that has a
 * circuit features it (the globe glides there) until the post is closed, the
 * panel is hidden, or compact mode hides the post.
 */
export function NewsPanel() {
  const { compact, visible } = useLayout((s) => s.widgets.news);
  const [openId, setOpenId] = useState<string | null>(null);
  const items = compact ? DEMO_NEWS.slice(0, COMPACT_ITEMS) : DEMO_NEWS;

  const open = visible ? items.find((n) => n.id === openId) : undefined;
  const shownId = open?.id ?? null;
  useEffect(() => {
    const item = DEMO_NEWS.find((n) => n.id === shownId);
    const location = item ? featuredLocationForNews(item) : null;
    return location ? holdFeatured(location) : undefined;
  }, [shownId]);

  return (
    <WidgetFrame id="news" title="News" meta="Fictional" anchorClassName="bottom-7 right-7" className="w-[300px] px-4 py-3">
      <ul className="mt-2 space-y-1.5 text-[12.5px] leading-snug text-ink">
        {items.map((n) => {
          const isOpen = n.id === shownId;
          return (
            <li key={n.id}>
              {n.circuitId ? (
                <button
                  type="button"
                  aria-pressed={isOpen}
                  title={isOpen ? 'Close: the globe returns' : 'Show on the globe'}
                  onClick={() => setOpenId(isOpen ? null : n.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape' && isOpen) {
                      e.stopPropagation();
                      setOpenId(null);
                    }
                  }}
                  className={`-mx-1.5 w-[calc(100%+0.75rem)] rounded-md px-1.5 py-0.5 text-left hover:bg-surface-raised ${isOpen ? 'bg-surface-raised' : ''}`}
                >
                  {n.headline}
                  {isOpen && <span className="mt-0.5 block text-[11px] text-accent">On the globe · {findCircuit(n.circuitId)?.name}</span>}
                </button>
              ) : (
                n.headline
              )}
            </li>
          );
        })}
      </ul>
    </WidgetFrame>
  );
}
