import { describe, expect, it } from 'vitest';
import type { RaceFixture } from './race';
import { battlesAt, indexAt, lapAt, locationAt, raceStateAt, replayRange, telemetryAt, trackStatusAt, tyreAt, weatherAt, type ReplayData } from './replay';

// Two cars, 3 laps of 90 s from t = 100 s; car 2 runs 1 s behind and pits at the end of lap 1.
const race: RaceFixture = {
  schemaVersion: 3,
  provider: 'openf1',
  providerSessionKey: 1,
  season: 2026,
  round: 1,
  session: 'race',
  startsAt: '2026-03-08T04:00:00Z',
  fetchedAt: '2026-03-09T00:00:00Z',
  totalLaps: 3,
  drivers: [
    { number: 1, code: 'AAA', name: 'A', team: 'T', colour: '#111111' },
    { number: 2, code: 'BBB', name: 'B', team: 'U', colour: '#222222' },
  ],
  classification: [
    { number: 1, position: 1, status: 'finished', laps: 3, duration: 270, gap: 0, points: 25 },
    { number: 2, position: 2, status: 'finished', laps: 3, duration: 271, gap: 1, points: 18 },
  ],
  grid: {},
  laps: {
    '1': { times: [90, 90, 90], starts: [100, 190, 280], sectors: [], pitOut: [], deleted: [] },
    '2': { times: [90, 90, 90], starts: [null, 191, 281], sectors: [], pitOut: [2], deleted: [] },
  },
  stints: [
    { number: 2, stint: 1, lapStart: 1, lapEnd: 1, compound: 'MEDIUM', tyreAge: 0 },
    { number: 2, stint: 2, lapStart: 2, lapEnd: 3, compound: 'HARD', tyreAge: 3 },
  ],
  pits: [{ number: 2, lap: 1, stationary: 2.4, lane: 20 }],
  neutralised: [{ kind: 'VSC', startLap: 2, endLap: 2 }],
};

const f32 = (a: number[]) => Float32Array.from(a);
const data: ReplayData = {
  schemaVersion: 1,
  season: 2026,
  round: 1,
  providerSessionKey: 1,
  fetchedAt: 'x',
  location: { '1': { t: f32([100, 101, 110]), x: Int16Array.from([0, 10, 50]), y: Int16Array.from([0, -10, 0]) } },
  positions: { '1': { t: f32([100]), position: Uint8Array.from([1]) }, '2': { t: f32([100]), position: Uint8Array.from([2]) } },
  intervals: {
    '1': { t: f32([100]), gap: f32([0]), interval: f32([NaN]), lapsDown: Uint8Array.from([0]) },
    '2': { t: f32([100]), gap: f32([0.8]), interval: f32([0.8]), lapsDown: Uint8Array.from([0]) },
  },
  weather: [
    { t: 50, air: 25, track: 35, humidity: 40, rainfall: false, windSpeed: 1, windDirection: 90 },
    { t: 160, air: 25, track: 34, humidity: 41, rainfall: true, windSpeed: 1, windDirection: 90 },
  ],
  radio: [],
};

describe('replay state', () => {
  it('finds samples and interpolates positions, leaving data gaps empty', () => {
    expect(indexAt([1, 2, 3], 2.5)).toBe(1);
    expect(indexAt([1, 2, 3], 0)).toBe(-1);
    expect(locationAt(data.location['1'], 100.5)).toEqual({ x: 5, y: -5 });
    expect(locationAt(data.location['1'], 105)).toBeNull();
    expect(locationAt(data.location['1'], 120)).toBeNull();
  });

  it('spans lap 1 to after the flag, and counts laps when lap 1 has no start', () => {
    expect(replayRange(race)).toEqual({ start: 100, end: 401 });
    expect(lapAt(race, 2, 99)).toBe(0);
    expect(lapAt(race, 2, 150)).toBe(1);
    expect(lapAt(race, 2, 200)).toBe(2);
  });

  it('reports tyres, track status and the flag', () => {
    expect(tyreAt(race, 2, 3)).toEqual({ compound: 'HARD', age: 4 });
    expect(trackStatusAt(race, 150)).toBe('green');
    expect(trackStatusAt(race, 200)).toBe('VSC');
    expect(trackStatusAt(race, 371)).toBe('chequered');
  });

  it('orders the field, marks the pit lane and finds battles', () => {
    const state = raceStateAt(race, data, 195);
    expect(state.map((c) => [c.number, c.position, c.lap, c.inPit])).toEqual([
      [1, 1, 2, false],
      [2, 2, 2, true],
    ]);
    expect(battlesAt(state)).toEqual([]);
    expect(battlesAt(raceStateAt(race, data, 250))).toEqual([{ ahead: 1, behind: 2, interval: expect.closeTo(0.8, 5) }]);
  });

  it('reads telemetry and weather at a time', () => {
    const car = { t: f32([10, 11]), speed: Uint16Array.from([300, 310]), throttle: Uint8Array.from([100, 99]), brake: Uint8Array.from([0, 100]), gear: Uint8Array.from([8, 7]), rpm: Uint16Array.from([11000, 10500]), drs: Uint8Array.from([12, 0]) };
    expect(telemetryAt(car, 10.5)).toEqual({ speed: 300, throttle: 100, brake: false, gear: 8, rpm: 11000, drs: true });
    expect(telemetryAt(car, 20)).toBeNull();
    expect(weatherAt(data.weather, 200)?.rainfall).toBe(true);
    expect(weatherAt(data.weather, 0)?.track).toBe(35);
  });

  it('marks a car out on lap 1 once the leader completes that lap, and a non-starter at once', () => {
    const out = (status: 'dnf' | 'dns') => ({
      ...race,
      classification: [race.classification[0]!, { ...race.classification[1]!, status, laps: 0, duration: null, gap: null, position: null }],
    });
    const car2 = (r: RaceFixture, t: number) => raceStateAt(r, data, t).find((c) => c.number === 2)!.retired;
    expect(car2(out('dnf'), 150)).toBe(false);
    expect(car2(out('dnf'), 285)).toBe(true);
    expect(car2(out('dns'), 101)).toBe(true);
  });
});
