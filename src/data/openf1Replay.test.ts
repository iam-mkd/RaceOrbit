import { describe, expect, it } from 'vitest';
import { packCarData, packIntervals, packLocation } from './openf1Replay';

const base = Date.parse('2026-03-08T04:00:00Z');

describe('replay packing', () => {
  it('packs location in time order relative to the session start', () => {
    const trace = packLocation(
      [
        { date: '2026-03-08T04:00:02.500Z', x: 30, y: 40 },
        { date: '2026-03-08T04:00:01Z', x: 10, y: -20 },
        { date: null, x: 1, y: 1 },
      ],
      base,
    );
    expect([...trace.t]).toEqual([1, 2.5]);
    expect([...trace.x]).toEqual([10, 30]);
    expect([...trace.y]).toEqual([-20, 40]);
  });

  it('packs telemetry and lapped intervals', () => {
    const car = packCarData([{ date: '2026-03-08T04:00:01Z', speed: 301, throttle: 104, brake: 100, n_gear: 8, rpm: 11500, drs: 12 }], base);
    expect([car.speed[0], car.throttle[0], car.brake[0], car.gear[0], car.drs[0]]).toEqual([301, 100, 100, 8, 12]);
    const iv = packIntervals([
      { t: 1, row: { gap_to_leader: 1.5, interval: 0.4 } },
      { t: 2, row: { gap_to_leader: '+1 LAP', interval: null } },
    ]);
    expect([...iv.gap].map((g) => (Number.isNaN(g) ? null : g))).toEqual([1.5, null]);
    expect([...iv.lapsDown]).toEqual([0, 1]);
  });
});
