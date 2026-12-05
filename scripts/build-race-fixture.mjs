// Builds a compact race fixture from OpenF1 (https://openf1.org, historical tier: personal use).
// Usage: node scripts/build-race-fixture.mjs <OpenF1 race session_key> <calendar round>
//   e.g. node scripts/build-race-fixture.mjs 11428 22   (2026 Qatar GP race)
// The session key names the event exactly: a country can host several events a season.
// Find it with https://api.openf1.org/v1/sessions?year=2026&session_name=Race
// Writes src/data/races/<year>-<round>-race.json. Check the output against the official classification.
import { writeFileSync, mkdirSync } from 'node:fs';
import { deletedLapsFrom, neutralisedPeriods } from './race-control.mjs';

const [sessionKey, round] = process.argv.slice(2);
if (!/^\d+$/.test(sessionKey ?? '') || !/^\d+$/.test(round ?? '')) {
  throw new Error('usage: build-race-fixture.mjs <race session_key> <calendar round>');
}
const BASE = 'https://api.openf1.org/v1';

async function get(path) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(`${BASE}/${path}`);
    if (res.status === 429) {
      await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
      continue;
    }
    if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
    const body = await res.json();
    return Array.isArray(body) ? body : [];
  }
  throw new Error(`${path}: rate limited`);
}
const pause = () => new Promise((r) => setTimeout(r, 400));

const [race] = await get(`sessions?session_key=${sessionKey}`);
if (!race || race.session_name !== 'Race') throw new Error(`Session ${sessionKey} is not a race session`);
const key = race.session_key;
const year = race.year;
if (!Number.isInteger(year) || year < 1950 || year > 2100) throw new Error(`Unexpected season ${year}`);
await pause();
// Qualifying from the same meeting (event), never matched by country.
const qualis = await get(`sessions?meeting_key=${race.meeting_key}&session_name=Qualifying`);
if (qualis.length > 1) throw new Error(`Meeting ${race.meeting_key} has ${qualis.length} qualifying sessions`);
const quali = qualis[0];
await pause();

const drivers = await get(`drivers?session_key=${key}`); await pause();
const results = await get(`session_result?session_key=${key}`); await pause();
// OpenF1 keys the starting grid to the qualifying session.
const grid = quali ? await get(`starting_grid?session_key=${quali.session_key}`) : []; await pause();
const laps = await get(`laps?session_key=${key}`); await pause();
const stints = await get(`stints?session_key=${key}`); await pause();
const pits = await get(`pit?session_key=${key}`); await pause();
const control = await get(`race_control?session_key=${key}`);

const deletedLaps = deletedLapsFrom(control);

const totalLaps = Math.max(...results.map((r) => r.number_of_laps ?? 0));
const lapTable = {};
for (const d of drivers) {
  const own = laps.filter((l) => l.driver_number === d.driver_number);
  const last = Math.max(0, ...own.map((l) => l.lap_number));
  const times = Array.from({ length: last }, () => null);
  const pitOut = [];
  // Raw times stay for the all-laps view; deleted laps are listed so metrics can exclude them.
  const deleted = [...(deletedLaps.get(d.driver_number) ?? [])].sort((a, b) => a - b);
  for (const l of own) {
    times[l.lap_number - 1] = l.lap_duration ?? null;
    if (l.is_pit_out_lap) pitOut.push(l.lap_number);
  }
  lapTable[d.driver_number] = { times, pitOut, deleted };
}

const neutralised = neutralisedPeriods(control, totalLaps);

const status = (r) => (r.dsq ? 'dsq' : r.dns ? 'dns' : r.dnf ? 'dnf' : 'finished');
const fixture = {
  schemaVersion: 2,
  provider: 'openf1',
  providerSessionKey: key,
  providerMeetingKey: race.meeting_key,
  season: Number(year),
  round: Number(round),
  session: 'race',
  startsAt: race.date_start,
  fetchedAt: new Date().toISOString(),
  totalLaps,
  drivers: drivers.map((d) => ({
    number: d.driver_number,
    code: d.name_acronym,
    name: `${d.first_name} ${d.last_name}`,
    team: d.team_name,
    colour: `#${d.team_colour}`,
  })),
  classification: results
    .map((r) => ({
      number: r.driver_number,
      position: r.position ?? null,
      status: status(r),
      laps: r.number_of_laps ?? 0,
      duration: typeof r.duration === 'number' ? r.duration : null,
      gap: r.gap_to_leader ?? null,
      points: r.points ?? 0,
    }))
    .sort((a, b) => (a.position ?? 99) - (b.position ?? 99) || b.laps - a.laps),
  grid: Object.fromEntries(grid.map((g) => [g.driver_number, g.position])),
  laps: lapTable,
  stints: stints.map((s) => ({
    number: s.driver_number,
    stint: s.stint_number,
    lapStart: s.lap_start,
    lapEnd: s.lap_end,
    compound: s.compound ?? 'UNKNOWN',
    tyreAge: s.tyre_age_at_start ?? null,
  })),
  pits: pits.map((p) => ({
    number: p.driver_number,
    lap: p.lap_number,
    stationary: p.stop_duration ?? null,
    lane: p.lane_duration ?? p.pit_duration ?? null,
  })),
  neutralised,
};

mkdirSync('src/data/races', { recursive: true });
const out = `src/data/races/${year}-${round}-race.json`;
writeFileSync(out, JSON.stringify(fixture) + '\n');
console.log(`${out}: ${fixture.drivers.length} drivers, ${laps.length} laps, ${stints.length} stints, ${pits.length} stops`);
