import { describe, expect, it } from 'vitest';
import { subsolarPoint } from './sun';

describe('subsolarPoint', () => {
  it('has ~0° declination at the March 2024 equinox (2024-03-20 03:06 UTC)', () => {
    const p = subsolarPoint(new Date(Date.UTC(2024, 2, 20, 3, 6)));
    expect(Math.abs(p.lat)).toBeLessThan(0.1);
  });

  it('has ~+23.44° declination at the June 2024 solstice (2024-06-20 20:51 UTC)', () => {
    const p = subsolarPoint(new Date(Date.UTC(2024, 5, 20, 20, 51)));
    expect(p.lat).toBeCloseTo(23.44, 1);
  });

  it('has ~-23.44° declination at the December 2025 solstice (2025-12-21 15:03 UTC)', () => {
    const p = subsolarPoint(new Date(Date.UTC(2025, 11, 21, 15, 3)));
    expect(p.lat).toBeCloseTo(-23.44, 1);
  });

  it('puts the sun over the Greenwich meridian near 12:00 UTC, offset by the equation of time', () => {
    // Early November the equation of time is ~+16.4 min, so solar noon at
    // Greenwich is ~11:43:36 UTC and the subsolar longitude at 12:00 is ~-4.1°.
    const nov = subsolarPoint(new Date(Date.UTC(2026, 10, 3, 12, 0)));
    expect(nov.lon).toBeCloseTo(-4.1, 0);
    // Mid-April the equation of time is ~0.
    const apr = subsolarPoint(new Date(Date.UTC(2026, 3, 15, 12, 0)));
    expect(Math.abs(apr.lon)).toBeLessThan(0.5);
  });

  it('moves west by ~15° per hour', () => {
    const a = subsolarPoint(new Date(Date.UTC(2026, 6, 1, 12, 0)));
    const b = subsolarPoint(new Date(Date.UTC(2026, 6, 1, 13, 0)));
    expect(a.lon - b.lon).toBeCloseTo(15, 0);
  });
});
