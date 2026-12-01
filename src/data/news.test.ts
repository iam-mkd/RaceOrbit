import { afterEach, describe, expect, it, vi } from 'vitest';
import { circuitForHeadline, fetchNews, isArticleUrl, latest, MAX_FEED_CHARS, parseRss } from './news';

const FEED = `<?xml version="1.0"?><rss version="2.0"><channel><title>Feed</title>
<item><title><![CDATA[Driver "A" wins in Abu Dhabi]]></title>
<link>https://example.com/a?x=1&amp;y=2</link><guid isPermaLink="false">101</guid>
<pubDate>Mon, 30 Nov 2026 14:56:30 +0000</pubDate></item>
<item><title>Team B &amp; C talk 2027 rules</title><link>https://example.com/b</link>
<pubDate>Tue, 01 Dec 2026 08:00:00 +0000</pubDate></item>
<item></item>
<item><title>No link here</title></item>
<item><title>Undated story</title><link>https://example.com/c</link></item>
</channel></rss>`;

describe('parseRss', () => {
  it('reads title, link, guid and date; decodes CDATA and entities; skips incomplete items', () => {
    const items = parseRss(FEED);
    expect(items.map((i) => i.headline)).toEqual(['Driver "A" wins in Abu Dhabi', 'Team B & C talk 2027 rules', 'Undated story']);
    expect(items[0]!).toMatchObject({ id: '101', url: 'https://example.com/a?x=1&y=2', circuitId: 'yas-marina' });
    expect(items[0]!.publishedAt).toBe(Date.UTC(2026, 10, 30, 14, 56, 30));
    expect(items[1]!).toMatchObject({ id: 'https://example.com/b', circuitId: null });
    expect(items[2]!.publishedAt).toBeUndefined();
  });

  it('throws on a non-RSS document', () => {
    expect(() => parseRss('<html><body>Blocked</body></html>')).toThrow();
  });
});

describe('latest', () => {
  it('orders newest first, undated last, and keeps the first N', () => {
    const items = parseRss(FEED);
    expect(latest(items, 2).map((i) => i.url)).toEqual(['https://example.com/b', 'https://example.com/a?x=1&y=2']);
    expect(latest(items).length).toBe(3);
  });
});

describe('circuitForHeadline', () => {
  it('matches whole words, case-insensitive, earliest mention first', () => {
    expect(circuitForHeadline('4 Winners and 5 Losers from Qatar')).toBe('lusail');
    expect(circuitForHeadline('From Las Vegas to Abu Dhabi')).toBe('las-vegas');
    expect(circuitForHeadline('monaco plans')).toBe('monaco');
    expect(circuitForHeadline('Spanish GP date confirmed')).toBe('madring');
    expect(circuitForHeadline('Spare parts shortage')).toBeNull();
    expect(circuitForHeadline('Spain-based team')).toBeNull();
  });
});

describe('isArticleUrl', () => {
  it('accepts only https links on the feed host', () => {
    expect(isArticleUrl('https://www.autosport.com/f1/news/x/1/')).toBe(true);
    expect(isArticleUrl('http://www.autosport.com/f1/news/x/1/')).toBe(false);
    expect(isArticleUrl('https://evil.example/f1')).toBe(false);
    expect(isArticleUrl('https://www.autosport.com.evil.example/')).toBe(false);
    expect(isArticleUrl('not a url')).toBe(false);
  });
});

describe('fetchNews', () => {
  afterEach(() => vi.unstubAllGlobals());
  const serve = (body: string) => vi.stubGlobal('fetch', vi.fn(async () => new Response(body)));
  const rss = (items: string) => `<rss version="2.0"><channel>${items}</channel></rss>`;

  it('drops off-site links', async () => {
    serve(rss('<item><title>A</title><link>https://www.autosport.com/a</link></item><item><title>B</title><link>https://evil.example/b</link></item>'));
    expect((await fetchNews()).map((i) => i.headline)).toEqual(['A']);
  });

  it('rejects an oversized feed without parsing it', async () => {
    serve(rss('<item><title>A</title><link>https://www.autosport.com/a</link></item>'.padEnd(MAX_FEED_CHARS + 1, ' ')));
    await expect(fetchNews()).rejects.toThrow('too large');
  });

  it('rejects a feed with no usable items, so the cache is kept', async () => {
    serve(rss(''));
    await expect(fetchNews()).rejects.toThrow('no usable items');
    serve(rss('<item><title>B</title><link>https://evil.example/b</link></item>'));
    await expect(fetchNews()).rejects.toThrow('no usable items');
  });
});
