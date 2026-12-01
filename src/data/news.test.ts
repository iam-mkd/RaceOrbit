import { describe, expect, it } from 'vitest';
import { circuitForHeadline, latest, parseRss } from './news';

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
