import { describe, expect, it } from 'vitest';
import { parseResults, parseStandings, RaceMismatchError } from './jolpica';

const driver = { givenName: 'Max', familyName: 'Verstappen' };

const standings = (key: string, rows: unknown[]) => ({
  MRData: { StandingsTable: { StandingsLists: [{ round: '21', [key]: rows }] } },
});

const results = (rows: unknown[]) => ({ MRData: { RaceTable: { Races: rows.length ? [{ Results: rows }] : [] } } });

describe('parseStandings', () => {
  const drivers = standings('DriverStandings', [
    { position: '1', points: '402', Driver: driver, Constructors: [{ name: 'Old' }, { name: 'Red Bull' }] },
    { positionText: '-', points: '0', Driver: driver, Constructors: [] },
  ]);
  const constructors = standings('ConstructorStandings', [{ position: '1', points: '666', Constructor: { name: 'Mercedes' } }]);

  it('reads both tables and the counted round', () => {
    expect(parseStandings(drivers, constructors)).toEqual({
      round: 21,
      drivers: [
        { position: '1', name: 'Max Verstappen', team: 'Red Bull', points: '402' },
        { position: '-', name: 'Max Verstappen', points: '0' },
      ],
      constructors: [{ position: '1', name: 'Mercedes', points: '666' }],
    });
  });

  it('returns null before any standings exist', () => {
    const empty = { MRData: { StandingsTable: { StandingsLists: [] } } };
    expect(parseStandings(empty, empty)).toBeNull();
  });

  it('throws on an unknown shape', () => {
    expect(() => parseStandings({}, {})).toThrow();
  });
});

describe('parseResults', () => {
  const row = (position: number, extra: object) => ({
    position: String(position),
    status: 'Lapped',
    Driver: driver,
    Constructor: { name: 'Red Bull' },
    ...extra,
  });

  it('keeps the top ten, with time or else status', () => {
    const rows = parseResults(
      results([
        row(1, { status: 'Finished', Time: { time: '1:27:39.624' } }),
        row(2, { Time: { time: '+4.593' } }),
        ...Array.from({ length: 10 }, (_, i) => row(i + 3, {})),
      ]),
    );
    expect(rows).toHaveLength(10);
    expect(rows[0]).toEqual({ position: '1', name: 'Max Verstappen', team: 'Red Bull', time: '1:27:39.624' });
    expect(rows[1]!.time).toBe('Lapped');
  });

  it('is empty while results are unpublished', () => {
    expect(parseResults(results([]))).toEqual([]);
  });

  it('throws on an unknown shape', () => {
    expect(() => parseResults({ MRData: {} })).toThrow();
  });

  it("checks the race date against the calendar round's weekend", () => {
    const dated = (date: string | undefined) => ({ MRData: { RaceTable: { Races: [{ date, Results: [row(1, {})] }] } } });
    const qatar = { startDate: '2026-11-27', endDate: '2026-11-29' };
    expect(parseResults(dated('2026-11-29'), qatar)).toHaveLength(1);
    // Las Vegas: Saturday-night race, dated the next day in UTC.
    expect(parseResults(dated('2026-11-22'), { startDate: '2026-11-19', endDate: '2026-11-21' })).toHaveLength(1);
    expect(() => parseResults(dated('2026-12-06'), qatar)).toThrow(RaceMismatchError);
    expect(() => parseResults(dated('2026-11-26'), qatar)).toThrow(RaceMismatchError);
    expect(() => parseResults(dated(undefined), qatar)).toThrow(RaceMismatchError);
    // Unpublished results are still just empty.
    expect(parseResults(results([]), qatar)).toEqual([]);
  });
});
