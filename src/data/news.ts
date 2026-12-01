import { fetch as tauriFetch } from '@tauri-apps/plugin-http';
import { isTauri } from '../platform/windowVisibility';

/**
 * Latest F1 headlines from Autosport's public RSS feed. Only the headline,
 * link and date are used; each item links back to the article.
 * Formula1.com's feed is not used: its items carry no dates.
 * Motorsport.com is not used either: it repeats Autosport's stories.
 */
export const NEWS_FEED = { source: 'Autosport', url: 'https://www.autosport.com/rss/f1/news/' } as const;
/** In the browser (dev, preview) the feed goes through Vite's proxy: the site sends no CORS headers. */
export const NEWS_PROXY_PATH = '/feeds/autosport';
export const NEWS_COUNT = 5;
const TIMEOUT_MS = 15_000;
/** The real feed is ~60 kB (50 items); anything far bigger is not parsed. */
export const MAX_FEED_CHARS = 2_000_000;

export interface NewsItem {
  id: string;
  headline: string;
  /** Article URL (http or https; fetchNews keeps only https on the feed's host). */
  url: string;
  /** Publish time, ms since epoch. */
  publishedAt?: number;
  circuitId: string | null;
}

/**
 * Words in a headline that tie it to a circuit, so opening the post can glide
 * the globe there. Matched whole-word, case-insensitive; the first circuit
 * whose word appears earliest wins.
 */
const CIRCUIT_WORDS: Record<string, string[]> = {
  sakhir: ['Bahrain', 'Sakhir'],
  jeddah: ['Saudi Arabian', 'Jeddah'],
  silverstone: ['Silverstone', 'British GP', 'British Grand Prix'],
  monza: ['Monza', 'Italian GP', 'Italian Grand Prix'],
  spa: ['Spa', 'Belgian GP', 'Belgian Grand Prix'],
  suzuka: ['Suzuka', 'Japanese GP', 'Japanese Grand Prix'],
  cota: ['COTA', 'Austin', 'United States GP', 'US GP', 'United States Grand Prix'],
  interlagos: ['Interlagos', 'Brazilian GP', 'Brazilian Grand Prix', 'São Paulo', 'Sao Paulo'],
  lusail: ['Qatar', 'Lusail', 'Losail'],
  'albert-park': ['Melbourne', 'Australian GP', 'Australian Grand Prix', 'Albert Park'],
  shanghai: ['Shanghai', 'Chinese GP', 'Chinese Grand Prix'],
  miami: ['Miami'],
  'gilles-villeneuve': ['Montreal', 'Canadian GP', 'Canadian Grand Prix'],
  monaco: ['Monaco'],
  catalunya: ['Barcelona', 'Catalunya'],
  'red-bull-ring': ['Red Bull Ring', 'Austrian GP', 'Austrian Grand Prix', 'Spielberg'],
  hungaroring: ['Hungaroring', 'Hungarian GP', 'Hungarian Grand Prix'],
  zandvoort: ['Zandvoort', 'Dutch GP', 'Dutch Grand Prix'],
  madring: ['Madring', 'Madrid', 'Spanish GP', 'Spanish Grand Prix'],
  baku: ['Baku', 'Azerbaijan'],
  'marina-bay': ['Singapore', 'Marina Bay'],
  'hermanos-rodriguez': ['Mexico City', 'Mexican GP', 'Mexican Grand Prix', 'Mexico GP'],
  'las-vegas': ['Las Vegas', 'Vegas'],
  'yas-marina': ['Abu Dhabi', 'Yas Marina'],
};

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const CIRCUIT_PATTERNS = Object.entries(CIRCUIT_WORDS).map(
  ([id, words]) => [id, new RegExp(`(?<![\\p{L}\\p{N}])(?:${words.map(escapeRe).join('|')})(?![\\p{L}\\p{N}])`, 'iu')] as const,
);

/** The circuit a headline is about, or null. */
export function circuitForHeadline(headline: string): string | null {
  let best: { id: string; index: number } | null = null;
  for (const [id, re] of CIRCUIT_PATTERNS) {
    const m = re.exec(headline);
    if (m && (!best || m.index < best.index)) best = { id, index: m.index };
  }
  return best?.id ?? null;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function decode(raw: string): string {
  const cdata = /^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/.exec(raw);
  const text = cdata
    ? (cdata[1] ?? '')
    : raw.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (all, e: string) => {
        if (e[0] === '#') {
          const code = e[1]?.toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
          return Number.isFinite(code) ? String.fromCodePoint(code) : all;
        }
        return ENTITIES[e.toLowerCase()] ?? all;
      });
  return text.replace(/\s+/g, ' ').trim();
}

const tag = (item: string, name: string) => {
  const m = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i').exec(item);
  return m ? decode(m[1] ?? '') : '';
};

/**
 * Items of an RSS 2.0 document, in feed order. Items without a title or an
 * http(s) link are skipped. Throws if the text is not an RSS document.
 */
export function parseRss(xml: string): NewsItem[] {
  if (!/<rss[\s>]/i.test(xml)) throw new Error('Not an RSS feed');
  const items: NewsItem[] = [];
  for (const m of xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)) {
    const body = m[1] ?? '';
    const headline = tag(body, 'title');
    const url = tag(body, 'link');
    if (!headline || !/^https?:\/\//i.test(url)) continue;
    const date = Date.parse(tag(body, 'pubDate'));
    items.push({
      id: tag(body, 'guid') || url,
      headline,
      url,
      publishedAt: Number.isNaN(date) ? undefined : date,
      circuitId: circuitForHeadline(headline),
    });
  }
  return items;
}

/** The newest NEWS_COUNT items (by date when dated, else feed order). */
export function latest(items: NewsItem[], count = NEWS_COUNT): NewsItem[] {
  return items
    .map((item, i) => ({ item, i }))
    .sort((a, b) => (b.item.publishedAt ?? 0) - (a.item.publishedAt ?? 0) || a.i - b.i)
    .slice(0, count)
    .map((x) => x.item);
}

const FEED_HOST = new URL(NEWS_FEED.url).hostname;

/** True for an https link on the feed's own site (the desktop opener allows only that too). */
export function isArticleUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && u.hostname === FEED_HOST;
  } catch {
    return false;
  }
}

/** Throws on an HTTP error, a non-RSS body, or a feed with no usable items, so the cache is kept. */
export async function fetchNews(): Promise<NewsItem[]> {
  const init = { signal: AbortSignal.timeout(TIMEOUT_MS) };
  const res = isTauri() ? await tauriFetch(NEWS_FEED.url, init) : await fetch(NEWS_PROXY_PATH, init);
  if (!res.ok) throw new Error(`News feed: HTTP ${res.status}`);
  const xml = await res.text();
  if (xml.length > MAX_FEED_CHARS) throw new Error('News feed: too large');
  const items = parseRss(xml).filter((i) => isArticleUrl(i.url));
  if (items.length === 0) throw new Error('News feed: no usable items');
  return latest(items);
}
