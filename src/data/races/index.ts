import { parseRaceFixture, type RaceFixture } from '../../domain/race';

/**
 * Race fixtures bundled with the app (built by scripts/build-race-fixture.mjs from OpenF1).
 * Each loads on demand, so the main bundle and the wallpaper do not carry lap data.
 */
const files = import.meta.glob<{ default: unknown }>('./*-race.json');

const keyOf = (season: number, round: number) => `./${season}-${round}-race.json`;

export function hasRaceData(season: number, round: number): boolean {
  return keyOf(season, round) in files;
}

/** Bundled races, newest first. */
export function availableRaces(): { season: number; round: number }[] {
  return Object.keys(files)
    .map((k) => k.match(/^\.\/(\d+)-(\d+)-race\.json$/))
    .filter((m): m is RegExpMatchArray => m !== null)
    .map((m) => ({ season: Number(m[1]), round: Number(m[2]) }))
    .sort((a, b) => b.season - a.season || b.round - a.round);
}

export async function loadRace(season: number, round: number): Promise<RaceFixture> {
  const load = files[keyOf(season, round)];
  if (!load) throw new Error('No data for this race');
  const race = parseRaceFixture((await load()).default);
  if (race.season !== season || race.round !== round) throw new Error('Race data is filed under the wrong round');
  return race;
}
