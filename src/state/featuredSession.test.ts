import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { findCircuit } from '../data/circuits';
import { demoWeekend } from '../data/providers/DemoScheduleProvider';
import type { ScheduleProvider } from '../data/providers/ScheduleProvider';
import { useFeaturedLocation } from './featuredLocationStore';
import { DEMO_NEWS } from '../data/demoNews';
import { featuredLocationFor, featuredLocationForNews, holdFeatured } from './featuredSession';
import { startScheduleClock, useSchedule } from './scheduleStore';

describe('featured location from the schedule', () => {
  afterEach(() => useFeaturedLocation.setState({ featured: null }));

  it("features the weekend's circuit with a plain-text label", () => {
    const w = demoWeekend(0);
    const c = findCircuit(w.circuitId)!;
    expect(featuredLocationFor(w)).toEqual({ lat: c.lat, lon: c.lon, label: `Formula 1 · ${c.name}` });
    expect(featuredLocationFor({ ...w, circuitId: 'nowhere' })).toBeNull();
  });

  it("features a news post's circuit; posts without a known circuit feature nothing", () => {
    const post = DEMO_NEWS.find((n) => n.circuitId === 'suzuka')!;
    const c = findCircuit('suzuka')!;
    expect(featuredLocationForNews(post)).toEqual({ lat: c.lat, lon: c.lon, label: `News · ${c.name}` });
    expect(featuredLocationForNews({ ...post, circuitId: null })).toBeNull();
    expect(featuredLocationForNews({ ...post, circuitId: 'nowhere' })).toBeNull();
  });

  it('sets the location while held and clears it on release', () => {
    const loc = featuredLocationFor(demoWeekend(1))!;
    const release = holdFeatured(loc);
    expect(useFeaturedLocation.getState().featured).toBe(loc);
    release();
    expect(useFeaturedLocation.getState().featured).toBeNull();
  });

  it('a stale release does not clear a newer featured location', () => {
    const a = featuredLocationFor(demoWeekend(0))!;
    const b = featuredLocationFor(demoWeekend(1))!;
    const releaseA = holdFeatured(a);
    const releaseB = holdFeatured(b);
    releaseA();
    expect(useFeaturedLocation.getState().featured).toBe(b);
    releaseB();
    expect(useFeaturedLocation.getState().featured).toBeNull();
  });

  it('releasing the newest hold hands the globe back to the one below', () => {
    const session = featuredLocationFor(demoWeekend(0))!;
    const post = featuredLocationFor(demoWeekend(1))!;
    const releaseSession = holdFeatured(session);
    const releasePost = holdFeatured(post);
    expect(useFeaturedLocation.getState().featured).toBe(post);
    releasePost();
    expect(useFeaturedLocation.getState().featured).toBe(session);
    releasePost(); // a second release is a no-op
    expect(useFeaturedLocation.getState().featured).toBe(session);
    releaseSession();
    expect(useFeaturedLocation.getState().featured).toBeNull();
  });
});

describe('schedule clock', () => {
  const H = 3_600_000;
  const w = demoWeekend(10);
  const practice = w.sessions[0]!;
  const qualifying = w.sessions[1]!;
  const provider: ScheduleProvider = {
    id: 'test',
    badge: 'DEMO',
    isDemo: true,
    championships: () => [],
    weekendsBetween: vi.fn(async () => [w]),
  };

  beforeEach(() => {
    vi.useFakeTimers();
    useSchedule.setState({ weekends: [], focus: null, last: null });
  });
  afterEach(() => vi.useRealTimers());

  it('tracks next -> live -> next and changes the store only on boundaries', async () => {
    let t = practice.startsAt - 2000;
    const stop = startScheduleClock(provider, useSchedule, () => t);
    await vi.advanceTimersByTimeAsync(0);
    expect(useSchedule.getState().focus).toMatchObject({ session: { id: practice.id }, live: false });

    const listener = vi.fn();
    const unsub = useSchedule.subscribe(listener);
    for (let i = 0; i < 5; i++) {
      t += 1000;
      await vi.advanceTimersByTimeAsync(1000);
    }
    // Five ticks crossed one boundary (practice start): one store update.
    expect(listener).toHaveBeenCalledTimes(1);
    expect(useSchedule.getState().focus).toMatchObject({ session: { id: practice.id }, live: true });

    t = practice.startsAt + practice.durationMin * 60_000 + 1;
    await vi.advanceTimersByTimeAsync(1000);
    expect(useSchedule.getState().focus).toMatchObject({ session: { id: qualifying.id }, live: false });
    expect(useSchedule.getState().last?.session.id).toBe(practice.id);

    unsub();
    stop();
    t += 10 * H;
    await vi.advanceTimersByTimeAsync(5000);
    expect(useSchedule.getState().focus?.session.id).toBe(qualifying.id);
  });
});
