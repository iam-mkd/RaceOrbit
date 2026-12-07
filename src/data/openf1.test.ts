import { describe, expect, it } from 'vitest';
import { alignStints, buildRaceFixture, clipStints, deletedLapsFrom, neutralisedPeriods, OpenF1Error, openF1Getter, pickRaceSession, reconcilePits, repairLapStarts } from './openf1';
import type { Stint } from '../domain/race';

let t = 0;
const msg = (lap: number | null, category: string, message: string, extra: Record<string, unknown> = {}) => ({ date: new Date(Date.UTC(2026, 0, 1, 0, 0, t++)).toISOString(), lap_number: lap, category, message, flag: null, scope: null, ...extra });

describe('neutralisedPeriods', () => {
  it('keeps a VSC that turns into a safety car', () => {
    const control = [
      msg(20, 'SafetyCar', 'VIRTUAL SAFETY CAR DEPLOYED'),
      msg(21, 'SafetyCar', 'SAFETY CAR DEPLOYED'),
      msg(24, 'SafetyCar', 'SAFETY CAR IN THIS LAP'),
    ];
    expect(neutralisedPeriods(control, 57)).toEqual([
      { kind: 'VSC', startLap: 20, endLap: 21 },
      { kind: 'SC', startLap: 21, endLap: 24 },
    ]);
  });

  it('keeps a red flag open until the track goes green, then a safety-car restart', () => {
    const control = [
      msg(30, 'SafetyCar', 'SAFETY CAR DEPLOYED'),
      msg(31, 'Flag', 'RED FLAG', { flag: 'RED', scope: 'Track' }),
      msg(31, 'Flag', 'YELLOW IN TRACK SECTOR 4', { flag: 'YELLOW', scope: 'Sector' }),
      msg(31, 'SafetyCar', 'SAFETY CAR DEPLOYED'),
      msg(32, 'Flag', 'GREEN LIGHT - PIT EXIT OPEN', { flag: 'GREEN', scope: 'Track' }),
      msg(34, 'SafetyCar', 'SAFETY CAR IN THIS LAP'),
    ];
    expect(neutralisedPeriods(control, 57)).toEqual([
      { kind: 'SC', startLap: 30, endLap: 31 },
      { kind: 'RED', startLap: 31, endLap: 32 },
      { kind: 'SC', startLap: 32, endLap: 34 },
    ]);
  });

  it('ends a red flag at the next track green and applies messages in time order', () => {
    const red = msg(12, 'Flag', 'RED FLAG', { flag: 'RED', scope: 'Track' });
    const green = msg(13, 'Flag', 'GREEN LIGHT - PIT EXIT OPEN', { flag: 'GREEN', scope: 'Track' });
    expect(neutralisedPeriods([green, red], 57)).toEqual([{ kind: 'RED', startLap: 12, endLap: 13 }]);
  });

  it('uses the last known lap when a message has no lap number', () => {
    const control = [
      msg(31, 'Flag', 'RED FLAG', { flag: 'RED', scope: 'Track' }),
      msg(31, 'SafetyCar', 'SAFETY CAR DEPLOYED'),
      msg(null, 'Flag', 'GREEN LIGHT - PIT EXIT OPEN', { flag: 'GREEN', scope: 'Track' }),
      msg(34, 'SafetyCar', 'SAFETY CAR IN THIS LAP'),
    ];
    expect(neutralisedPeriods(control, 57)).toEqual([
      { kind: 'RED', startLap: 31, endLap: 31 },
      { kind: 'SC', startLap: 31, endLap: 34 },
    ]);
  });

  it('closes a period still open at the flag', () => {
    expect(neutralisedPeriods([msg(55, 'SafetyCar', 'SAFETY CAR DEPLOYED')], 57)).toEqual([{ kind: 'SC', startLap: 55, endLap: 57 }]);
  });
});

describe('neutralisedPeriods, 2026 format', () => {
  it('reads a red flag after a safety car and a standing restart (2026 Italian GP)', () => {
    const control = [
      msg(3, 'SafetyCar', 'SAFETY CAR DEPLOYED'),
      msg(3, 'SessionStatus', 'SESSION ABORTED'),
      msg(3, 'Other', 'RED FLAG - RACE SUSPENDED'),
      msg(4, 'Flag', 'TRACK CLEAR', { flag: 'CLEAR', scope: 'Track' }),
      msg(4, 'SessionStatus', 'SESSION STARTED'),
      msg(4, 'Other', 'STANDING START'),
      msg(5, 'Other', 'EXTRA FORMATION LAP'),
      msg(6, 'Other', 'OVERTAKE ENABLED'),
      msg(28, 'SafetyCar', 'VSC DEPLOYED'),
      msg(29, 'SafetyCar', 'VSC ENDING'),
    ];
    expect(neutralisedPeriods(control, 53)).toEqual([
      { kind: 'SC', startLap: 3, endLap: 3 },
      { kind: 'RED', startLap: 3, endLap: 6 },
      { kind: 'VSC', startLap: 28, endLap: 29 },
    ]);
  });

  it('hands a 2026 red flag to a safety-car restart when the session starts', () => {
    const control = [
      msg(20, 'Other', 'RED FLAG - RACE SUSPENDED'),
      msg(20, 'SafetyCar', 'SAFETY CAR DEPLOYED'),
      msg(21, 'SessionStatus', 'SESSION STARTED'),
      msg(23, 'SafetyCar', 'SAFETY CAR IN THIS LAP'),
    ];
    expect(neutralisedPeriods(control, 57)).toEqual([
      { kind: 'RED', startLap: 20, endLap: 21 },
      { kind: 'SC', startLap: 21, endLap: 23 },
    ]);
  });

  it('ends a resumed red flag at the restart if overtaking is never re-enabled', () => {
    const control = [msg(68, 'Other', 'RED FLAG - RACE SUSPENDED'), msg(68, 'SessionStatus', 'SESSION STARTED')];
    expect(neutralisedPeriods(control, 78)).toEqual([{ kind: 'RED', startLap: 68, endLap: 68 }]);
  });
});

describe('deletedLapsFrom', () => {
  it('applies deletions and reinstatements in time order', () => {
    const del = msg(20, 'Other', 'CAR 6 (HAD) TIME 1:28.157 DELETED - TRACK LIMITS AT TURN 10 LAP 19 19:32:00');
    const back = msg(25, 'Other', 'CAR 6 (HAD) TIME 1:28.157 REINSTATED - LAP 19 19:50:00');
    const pit = msg(27, 'Other', 'CAR 18 (STR) LAP DELETED - TRACK LIMITS AT TURN 4 LAP 24 19:40:12 (PIT)');
    const result = deletedLapsFrom([back, pit, del]);
    expect([...(result.get(6) ?? [])]).toEqual([]);
    expect([...(result.get(18) ?? [])]).toEqual([24]);
  });
});

describe('pickRaceSession', () => {
  const window = { startsAt: Date.parse('2026-11-27T00:00:00Z'), endsAt: Date.parse('2026-11-30T00:00:00Z') };
  const race = (key: number, date: string) => ({ session_key: key, session_name: 'Race', date_start: date });

  it('takes the one race inside the weekend', () => {
    const sessions = [race(1, '2026-11-22T04:00:00Z'), race(2, '2026-11-29T16:00:00Z'), race(3, '2026-12-06T13:00:00Z')];
    expect(pickRaceSession(sessions, window).session_key).toBe(2);
  });

  it('reports a weekend without a race as unavailable, and refuses two', () => {
    expect(() => pickRaceSession([race(1, '2026-11-22T04:00:00Z')], window)).toThrow(expect.objectContaining({ kind: 'unavailable' }));
    expect(() => pickRaceSession([race(1, '2026-11-29T16:00:00Z'), race(2, '2026-11-28T16:00:00Z')], window)).toThrow(OpenF1Error);
  });
});

describe('openF1Getter', () => {
  const reply = (status: number, body: unknown = []) => async () => ({ status, ok: status >= 200 && status < 300, json: async () => body });

  it('reports a live-session lockout as busy', async () => {
    await expect(openF1Getter(reply(401), 'x', 0)('laps')).rejects.toMatchObject({ kind: 'busy' });
  });

  it('names the live-session lock when a request cannot be read at all', async () => {
    const blocked = async () => Promise.reject(new TypeError('Failed to fetch'));
    await expect(openF1Getter(blocked, 'x', 0)('laps')).rejects.toMatchObject({ kind: 'unreachable', message: expect.stringContaining('live F1 session') });
  });

  it('retries after a rate limit, then gives up', async () => {
    let calls = 0;
    const flaky = async () => ({ status: ++calls < 3 ? 429 : 200, ok: calls >= 3, json: async () => [1], headers: { get: () => '1' } });
    await expect(openF1Getter(flaky, 'x', 0, 0)('laps')).resolves.toEqual([1]);
    expect(calls).toBe(3);
    await expect(openF1Getter(reply(429), 'x', 0, 0)('laps')).rejects.toMatchObject({ kind: 'failed' });
  });

  it('reports other errors as failed and returns arrays only', async () => {
    await expect(openF1Getter(reply(500), 'x', 0)('laps')).rejects.toMatchObject({ kind: 'failed' });
    await expect(openF1Getter(reply(200, { detail: 'x' }), 'x', 0)('laps')).resolves.toEqual([]);
  });

  it('reads 404 "No results found." as no team radio, and as failed for other streams or 404s', async () => {
    await expect(openF1Getter(reply(404, { detail: 'No results found.' }), 'x', 0)('team_radio?session_key=1')).resolves.toEqual([]);
    await expect(openF1Getter(reply(404, { detail: 'Not Found' }), 'x', 0)('team_radio?session_key=1')).rejects.toMatchObject({ kind: 'failed' });
    for (const path of ['car_data?session_key=1&driver_number=1', 'location?session_key=1&driver_number=1', 'laps?session_key=1'])
      await expect(openF1Getter(reply(404, { detail: 'No results found.' }), 'x', 0)(path)).rejects.toMatchObject({ kind: 'failed' });
  });
});

describe('buildRaceFixture', () => {
  it('records lap starts relative to the session start, and the classification', () => {
    const fixture = buildRaceFixture(
      {
        race: { session_key: 9, session_name: 'Race', year: 2026, date_start: '2026-11-29T16:00:00+00:00' },
        drivers: [{ driver_number: 1, name_acronym: 'AAA', first_name: 'Ann', last_name: 'A', team_name: 'T', team_colour: '112233' }],
        results: [{ driver_number: 1, position: 1, number_of_laps: 2, duration: 180.5, gap_to_leader: 0, points: 25 }],
        grid: [{ driver_number: 1, position: 3 }],
        laps: [
          { driver_number: 1, lap_number: 2, lap_duration: 90.25, date_start: '2026-11-29T16:03:10.250+00:00', is_pit_out_lap: false, duration_sector_1: 30, duration_sector_2: 30.25, duration_sector_3: null },
          { driver_number: 1, lap_number: 1, lap_duration: null, date_start: null, is_pit_out_lap: false },
        ],
        stints: [],
        pits: [],
        control: [],
      },
      22,
      '2026-12-01T00:00:00Z',
    );
    expect(fixture).toMatchObject({ schemaVersion: 3, season: 2026, round: 22, totalLaps: 2, grid: { '1': 3 } });
    expect(fixture.laps['1']).toEqual({ times: [null, 90.25], starts: [null, 190.25], sectors: [[null, null, null], [30, 30.25, null]], pitOut: [], deleted: [] });
    expect(fixture.classification[0]).toMatchObject({ number: 1, status: 'finished', duration: 180.5, gap: 0 });
  });
});

describe('repairLapStarts', () => {
  it('leaves consistent starts alone', () => {
    expect(repairLapStarts([0, 90, 180], [90, 90, 90])).toEqual([0, 90, 180]);
  });

  it('fixes one start that is off by a second or two', () => {
    expect(repairLapStarts([0, 90, 182.5, 270], [90, 90, 90, 90])).toEqual([0, 90, 180, 270]);
  });

  it('shifts back a run stamped one lap late, up to the duplicated start where it lines up again', () => {
    // Laps 3-5 carry the next lap's start; lap 6 repeats lap 5's start (the missed crossing returns).
    expect(repairLapStarts([0, 90, 270, 360, 450, 450, 540], [90, 90, 90, 90, null, 90, 90])).toEqual([0, 90, 180, 270, 360, 450, 540]);
  });

  it('leaves a late-stamped run alone when a start in it can be neither recomputed nor shifted', () => {
    expect(repairLapStarts([0, 180, 270, null, 450, 450], [90, 90, null, 90, null, 90])).toEqual([0, 180, 270, null, 450, 450]);
  });

  it('keeps a lone jump: the lap time is the odd one (e.g. a red-flag stoppage left out of it)', () => {
    expect(repairLapStarts([0, 90, 180, 300, 390], [90, 90, 64.4, 90, 90])).toEqual([0, 90, 180, 300, 390]);
  });
});

describe('reconcilePits', () => {
  const laps = { 1: { times: [], starts: [0, 90, 180, 270, 360, 450], sectors: [], pitOut: [3, 6], deleted: [] } };

  it('keeps a stop whose lap matches a pit-out lap', () => {
    expect(reconcilePits(laps, [{ number: 1, lap: 2, stationary: 2.4, lane: 20, t: 175 }])).toEqual([
      { number: 1, lap: 2, stationary: 2.4, lane: 20 },
      { number: 1, lap: 5, stationary: null, lane: null },
    ]);
  });

  it('takes the lap from the timestamp when the lap number fits no pit-out lap, and drops duplicates', () => {
    const rows = [
      { number: 1, lap: 46, stationary: 2.9, lane: 18.3, t: 440 },
      { number: 1, lap: 5, stationary: null, lane: 18.3, t: null },
      { number: 1, lap: 2, stationary: 2.5, lane: 19, t: 170 },
    ];
    expect(reconcilePits(laps, rows)).toEqual([
      { number: 1, lap: 2, stationary: 2.5, lane: 19 },
      { number: 1, lap: 5, stationary: 2.9, lane: 18.3 },
    ]);
  });

  it('moves a stop numbered by its pit-out lap, or timed just after the line, to the lap before', () => {
    expect(reconcilePits(laps, [{ number: 1, lap: 3, stationary: 2.5, lane: 19, t: null }])).toEqual([
      { number: 1, lap: 2, stationary: 2.5, lane: 19 },
      { number: 1, lap: 5, stationary: null, lane: null },
    ]);
    expect(reconcilePits(laps, [{ number: 1, lap: 46, stationary: 2.9, lane: 18.3, t: 185 }])).toEqual([
      { number: 1, lap: 2, stationary: 2.9, lane: 18.3 },
      { number: 1, lap: 5, stationary: null, lane: null },
    ]);
  });

  it('drops a pit-lane start numbered by its pit-out lap 1 (not a stop on lap 0)', () => {
    const fromPits = { 1: { ...laps[1], pitOut: [1, 3] } };
    expect(reconcilePits(fromPits, [{ number: 1, lap: 1, stationary: null, lane: 30, t: -100 }]).map((p) => p.lap)).toEqual([2]);
  });

  it('keeps a stop but not a pit-lane time that includes a red-flag stoppage', () => {
    expect(reconcilePits(laps, [{ number: 1, lap: 2, stationary: 3.1, lane: 1571.5, t: 175 }])[0]).toEqual({ number: 1, lap: 2, stationary: 3.1, lane: null });
  });

  it('does not count a pit-lane start as a stop', () => {
    const fromPits = { 1: { ...laps[1], pitOut: [1] } };
    expect(reconcilePits(fromPits, [{ number: 1, lap: 0, stationary: null, lane: 40, t: -300 }])).toEqual([]);
  });
});

describe('alignStints', () => {
  const stint = (n: number, lapStart: number, lapEnd: number, compound: string): Stint => ({ number: 1, stint: n, lapStart, lapEnd, compound, tyreAge: 0 });

  it('starts each stint on the lap after its stop', () => {
    const stints = [stint(1, 1, 9, 'INTERMEDIATE'), stint(2, 10, 30, 'SOFT')];
    expect(alignStints(stints, [{ number: 1, lap: 16, stationary: 2.7, lane: 24 }])).toEqual([stint(1, 1, 16, 'INTERMEDIATE'), stint(2, 17, 30, 'SOFT')]);
  });

  it('trims overlaps when stints and stops do not pair up (e.g. a drive-through)', () => {
    const stints = [stint(1, 1, 20, 'UNKNOWN'), stint(2, 15, 34, 'MEDIUM'), stint(3, 35, 58, 'SOFT')];
    expect(alignStints(stints, [])).toEqual([stint(1, 1, 14, 'UNKNOWN'), stint(2, 15, 34, 'MEDIUM'), stint(3, 35, 58, 'SOFT')]);
  });
});

describe('clipStints', () => {
  const stint = (number: number, lapStart: number, lapEnd: number): Stint => ({ number, stint: 1, lapStart, lapEnd, compound: 'SOFT', tyreAge: 0 });

  it('drops a stint after the flag and clips one running past it', () => {
    const completed = new Map([[12, 44], [7, 0]]);
    expect(clipStints([stint(12, 20, 46), stint(12, 45, 45), stint(7, 1, 3)], completed)).toEqual([stint(12, 20, 44), stint(7, 1, 3)]);
  });
});
