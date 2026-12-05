import { describe, expect, it } from 'vitest';
import { F1_SEASONS } from '../calendars';
import { availableRaces, loadRace } from '.';

// The fixture script takes the calendar round from the operator; check it against the calendar.
describe('bundled race fixtures', () => {
  it.each(availableRaces())('$season round $round starts on its calendar weekend', async ({ season, round }) => {
    const race = await loadRace(season, round);
    expect([race.season, race.round]).toEqual([season, round]);
    const weekend = F1_SEASONS.find((s) => s.season === season)?.rounds.find((r) => r.round === round);
    expect(weekend).toBeDefined();
    const day = race.startsAt.slice(0, 10);
    expect(day >= weekend!.startDate && day <= weekend!.endDate).toBe(true);
  });
});
