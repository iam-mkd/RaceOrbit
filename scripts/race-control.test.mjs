import { describe, expect, it } from 'vitest';
import { deletedLapsFrom, neutralisedPeriods } from './race-control.mjs';

let t = 0;
const msg = (lap, category, message, extra = {}) => ({ date: new Date(Date.UTC(2026, 0, 1, 0, 0, t++)).toISOString(), lap_number: lap, category, message, flag: null, scope: null, ...extra });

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
