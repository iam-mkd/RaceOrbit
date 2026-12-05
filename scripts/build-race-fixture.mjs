// Builds a compact race fixture from OpenF1 (https://openf1.org, historical tier: personal use).
// Usage: node scripts/build-race-fixture.mjs <year> <country name> <calendar round>
//   e.g. node scripts/build-race-fixture.mjs 2026 Qatar 22
// Writes src/data/races/<year>-<round>-race.json. Check the output against the official classification.
import { writeFileSync, mkdirSync } from 'node:fs';

const [year, country, round] = process.argv.slice(2);
if (!year || !country || !round) throw new Error('usage: build-race-fixture.mjs <year> <country> <round>');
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

const sessions = await get(`sessions?year=${year}&country_name=${encodeURIComponent(country)}`);
const race = sessions.find((s) => s.session_name === 'Race');
const quali = sessions.find((s) => s.session_name === 'Qualifying');
if (!race) throw new Error('No race session');
const key = race.session_key;

const drivers = await get(`drivers?session_key=${key}`); await pause();
const results = await get(`session_result?session_key=${key}`); await pause();
// OpenF1 keys the starting grid to the qualifying session.
const grid = quali ? await get(`starting_grid?session_key=${quali.session_key}`) : []; await pause();
const laps = await get(`laps?session_key=${key}`); await pause();
const stints = await get(`stints?session_key=${key}`); await pause();
const pits = await get(`pit?session_key=${key}`); await pause();
const control = await get(`race_control?session_key=${key}`);

const totalLaps = Math.max(...results.map((r) => r.number_of_laps ?? 0));
const lapTable = {};
for (const d of drivers) {
  const own = laps.filter((l) => l.driver_number === d.driver_number);
  const last = Math.max(0, ...own.map((l) => l.lap_number));
  const times = Array.from({ length: last }, () => null);
  const pitOut = [];
  for (const l of own) {
    times[l.lap_number - 1] = l.lap_duration ?? null;
    if (l.is_pit_out_lap) pitOut.push(l.lap_number);
  }
  lapTable[d.driver_number] = { times, pitOut };
}

// Neutralised periods from race control: VSC / safety car deployed .. ending / in this lap.
const neutralised = [];
let open = null;
for (const m of control.filter((c) => c.category === 'SafetyCar')) {
  const msg = m.message.toUpperCase();
  const kind = msg.includes('VIRTUAL') || msg.startsWith('VSC') ? 'VSC' : 'SC';
  if (msg.includes('DEPLOYED')) open = { kind, startLap: m.lap_number };
  else if (open && (msg.includes('ENDING') || msg.includes('IN THIS LAP'))) {
    neutralised.push({ ...open, endLap: m.lap_number });
    open = null;
  }
}
if (open) neutralised.push({ ...open, endLap: totalLaps });

const status = (r) => (r.dsq ? 'dsq' : r.dns ? 'dns' : r.dnf ? 'dnf' : 'finished');
const fixture = {
  schemaVersion: 1,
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
