import { ArrowUpRight } from 'lucide-react';
import { openUrl } from '@tauri-apps/plugin-opener';
import { useEffect, useState } from 'react';
import { findCircuit } from '../data/circuits';
import { NEWS_FEED } from '../data/news';
import { isTauri } from '../platform/windowVisibility';
import { featuredLocationForNews, holdFeatured } from '../state/featuredSession';
import { useNews } from '../state/newsStore';
import { useLayout } from '../widgets/layoutStore';
import { WidgetFrame } from '../widgets/WidgetFrame';

const COMPACT_ITEMS = 2;

function openArticle(url: string) {
  if (isTauri()) void openUrl(url);
  else window.open(url, '_blank', 'noopener,noreferrer');
}

const published = (ms: number) =>
  new Date(ms).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/**
 * The latest F1 headlines from Autosport's RSS feed. Opening a post shows its
 * article link and, if the headline names a circuit, features it (the globe
 * glides there) until the post is closed, the panel is hidden, or compact
 * mode hides the post.
 */
export function NewsPanel() {
  const { compact, visible } = useLayout((s) => s.widgets.news);
  const { items: all, failed } = useNews();
  const [openId, setOpenId] = useState<string | null>(null);
  const items = compact ? all.slice(0, COMPACT_ITEMS) : all;

  const open = visible ? items.find((n) => n.id === openId) : undefined;
  const shownId = open?.id ?? null;
  useEffect(() => {
    const item = all.find((n) => n.id === shownId);
    const location = item ? featuredLocationForNews(item) : null;
    return location ? holdFeatured(location) : undefined;
  }, [shownId, all]);

  return (
    <WidgetFrame id="news" title="News" meta={NEWS_FEED.source} anchorClassName="relative" className="w-[300px] px-4 py-3">
      {items.length === 0 && <p className="mt-2 text-[12px] text-ink-faint">{failed ? 'News unavailable. Retrying later.' : 'Loading…'}</p>}
      <ul className="mt-2 space-y-1.5 text-[13px] leading-snug text-ink">
        {items.map((n) => {
          const isOpen = n.id === shownId;
          const circuit = findCircuit(n.circuitId);
          return (
            <li key={n.id}>
              <button
                type="button"
                aria-expanded={isOpen}
                title={isOpen ? 'Close' : circuit ? 'Show on the globe' : 'Show the link'}
                onClick={() => setOpenId(isOpen ? null : n.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape' && isOpen) {
                    e.stopPropagation();
                    setOpenId(null);
                  }
                }}
                className={`-mx-1.5 w-[calc(100%+0.75rem)] rounded-md px-1.5 py-0.5 text-left transition-colors duration-150 ease-out-strong hover:bg-surface-raised ${isOpen ? 'flood flood-edge bg-surface-raised' : ''}`}
              >
                {n.headline}
                {n.publishedAt !== undefined && <span className="ml-1.5 text-[12px] text-ink-faint">{published(n.publishedAt)}</span>}
                {isOpen && circuit && <span className="mt-0.5 block text-[12px] text-accent">On the globe · {circuit.name}</span>}
              </button>
              {isOpen && (
                <button
                  type="button"
                  onClick={() => openArticle(n.url)}
                  className="mt-0.5 inline-flex items-center gap-1 text-[12px] text-ink underline decoration-line-strong underline-offset-4 transition-colors duration-150 ease-out-strong hover:decoration-ink"
                >
                  Read on {NEWS_FEED.source}
                  <ArrowUpRight aria-hidden className="size-3.5" />
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-1.5 text-[12px] leading-snug text-ink-faint">
        {failed && items.length > 0 && <span className="block text-accent">Update failed · showing saved news</span>}
        Headlines: {NEWS_FEED.source} RSS
      </p>
    </WidgetFrame>
  );
}
