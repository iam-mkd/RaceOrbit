import { describe, expect, it } from 'vitest';
import { F1_SEASONS } from '../calendars';
import { findCircuit } from '../circuits';
import { roundWindow } from '../../domain/calendar';
import { availableRaces, loadRace } from '.';

// The fixture script takes the calendar round from the operator; check it against the calendar.
describe('bundled race fixtures', () => {
  it.each(availableRaces())('$season round $round starts on its calendar weekend', async ({ season, round }) => {
    const race = await loadRace(season, round);
    expect([race.season, race.round]).toEqual([season, round]);
    const weekend = F1_SEASONS.find((s) => s.season === season)?.rounds.find((r) => r.round === round);
    const timeZone = weekend && findCircuit(weekend.circuitId)?.timeZone;
    expect(timeZone).toBeDefined();
    // Weekend days are circuit-local: a Saturday-night race (Las Vegas) starts on Sunday in UTC.
    const { startsAt, endsAt } = roundWindow(weekend!, timeZone!);
    const start = Date.parse(race.startsAt);
    expect(start >= startsAt && start < endsAt).toBe(true);
  });

  it('places a Saturday-night race inside a Thursday–Saturday weekend', () => {
    const vegas = F1_SEASONS.find((s) => s.season === 2026)!.rounds.find((r) => r.circuitId === 'las-vegas')!;
    const { startsAt, endsAt } = roundWindow(vegas, findCircuit('las-vegas')!.timeZone);
    const start = Date.parse('2026-11-22T04:00:00Z'); // Saturday 20:00 in Las Vegas
    expect(start >= startsAt && start < endsAt).toBe(true);
  });
});
