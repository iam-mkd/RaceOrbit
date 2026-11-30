import type { SessionKind } from '../domain/schedule';

/** Invented drivers for the demo timing. Fictional names; no real people or teams. */
export const FICTIONAL_DRIVERS = [
  { code: 'VAL', name: 'Ines Valtora' },
  { code: 'KOR', name: 'Matti Korhaven' },
  { code: 'DRU', name: 'Leon Drummel' },
  { code: 'SAB', name: 'Rafa Sabrenno' },
  { code: 'OKE', name: 'Tunde Okereme' },
  { code: 'LIN', name: 'Yara Lindqvarn' },
  { code: 'HAS', name: 'Kenji Hasebrook' },
  { code: 'MOR', name: 'Celia Morvane' },
  { code: 'PET', name: 'Arno Petravic' },
  { code: 'QUI', name: 'Noa Quillfeather' },
  { code: 'BRE', name: 'Dario Brennholt' },
  { code: 'ASH', name: 'Priya Ashcombe' },
] as const;

export interface TimingRow {
  position: number;
  code: string;
  name: string;
  laps: number;
  /** Null until the driver has completed a lap. */
  bestLapMs: number | null;
  /** "Leader", "+1.234", "+1 lap", or "No time". */
  gap: string;
}

/** FNV-1a hash of a string to a 32-bit seed. */
function hashSeed(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32: small deterministic PRNG returning [0, 1). */
function rng(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface DriverLaps {
  /** cumulative[i] = elapsed ms when lap i+1 was completed. */
  cumulative: number[];
  /** bestUpTo[i] = best lap among laps 1..i+1. */
  bestUpTo: number[];
}

function lapCount(d: DriverLaps, elapsedMs: number): number {
  let lo = 0;
  let hi = d.cumulative.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (d.cumulative[mid]! <= elapsedMs) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

const fmtGap = (ms: number) => `+${(ms / 1000).toFixed(3)}`;

/**
 * Demo timing: a deterministic, invented session for `seed` (use the session id).
 * Every driver laps continuously from the start; lap times are a per-session
 * base pace, a per-driver offset and per-lap noise, with a slow first lap.
 * Practice and qualifying rank by best lap, the race by laps then elapsed time.
 * `at(elapsed)` past the end returns the final classification.
 */
export function createTimingSimulation(seed: string, kind: SessionKind, durationMs: number) {
  const random = rng(hashSeed(seed));
  const baseLap = 80_000 + random() * 25_000;
  const drivers = FICTIONAL_DRIVERS.map((driver, i) => {
    const pace = baseLap + i * 120 + random() * 400;
    const cumulative: number[] = [];
    const bestUpTo: number[] = [];
    let t = 0;
    let best = Infinity;
    for (let lap = 0; t <= durationMs; lap++) {
      const noise = (random() + random() + random() - 1.5) * 500;
      const lapMs = Math.round(pace + noise + (lap === 0 ? 8_000 : 0));
      t += lapMs;
      if (t > durationMs) break;
      best = Math.min(best, lapMs);
      cumulative.push(t);
      bestUpTo.push(best);
    }
    return { driver, laps: { cumulative, bestUpTo } };
  });

  return {
    at(elapsedMs: number): TimingRow[] {
      const e = Math.min(Math.max(0, elapsedMs), durationMs);
      const rows = drivers.map(({ driver, laps }) => {
        const n = lapCount(laps, e);
        return {
          driver,
          laps: n,
          best: n > 0 ? laps.bestUpTo[n - 1]! : null,
          lastAt: n > 0 ? laps.cumulative[n - 1]! : Infinity,
          cumulative: laps.cumulative,
        };
      });

      if (kind === 'race') rows.sort((a, b) => b.laps - a.laps || a.lastAt - b.lastAt);
      else rows.sort((a, b) => (a.best ?? Infinity) - (b.best ?? Infinity) || b.laps - a.laps);

      const leader = rows[0]!;
      return rows.map((r, i): TimingRow => {
        let gap: string;
        if (r.laps === 0) gap = 'No time';
        else if (i === 0) gap = 'Leader';
        else if (kind !== 'race') gap = fmtGap((r.best ?? 0) - (leader.best ?? 0));
        else if (r.laps < leader.laps) {
          const down = leader.laps - r.laps;
          gap = `+${down} lap${down > 1 ? 's' : ''}`;
        } else gap = fmtGap(r.lastAt - leader.cumulative[r.laps - 1]!);
        return { position: i + 1, code: r.driver.code, name: r.driver.name, laps: r.laps, bestLapMs: r.best, gap };
      });
    },
  };
}

export function formatLap(ms: number): string {
  const m = Math.floor(ms / 60_000);
  const s = (ms % 60_000) / 1000;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}
