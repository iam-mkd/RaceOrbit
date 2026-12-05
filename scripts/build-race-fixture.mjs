// Builds a compact race fixture from OpenF1 (https://openf1.org, historical tier: personal use)
// with the same adapter the app downloads races with (src/data/openf1.ts, run by Node's type stripping).
// Usage: node scripts/build-race-fixture.mjs <OpenF1 race session_key> <calendar round>
//   e.g. node scripts/build-race-fixture.mjs 11428 22   (2026 Qatar GP race)
// The session key names the event exactly: a country can host several events a season.
// Find it with https://api.openf1.org/v1/sessions?year=2026&session_name=Race
// Writes src/data/races/<year>-<round>-race.json. Check the output against the official classification.
import { writeFileSync, mkdirSync } from 'node:fs';
import { downloadRaceSession, openF1Getter } from '../src/data/openf1.ts';

const [sessionKey, round] = process.argv.slice(2);
if (!/^\d+$/.test(sessionKey ?? '') || !/^\d+$/.test(round ?? '')) {
  throw new Error('usage: build-race-fixture.mjs <race session_key> <calendar round>');
}

const fixture = await downloadRaceSession(openF1Getter(fetch), Number(sessionKey), Number(round));
mkdirSync('src/data/races', { recursive: true });
const out = `src/data/races/${fixture.season}-${fixture.round}-race.json`;
writeFileSync(out, JSON.stringify(fixture) + '\n');
const laps = Object.values(fixture.laps).reduce((n, l) => n + l.times.filter((t) => t != null).length, 0);
console.log(`${out}: ${fixture.drivers.length} drivers, ${laps} timed laps, ${fixture.stints.length} stints, ${fixture.pits.length} stops`);
