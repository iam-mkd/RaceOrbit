// Weekly job (.github/workflows/replays.yml): for every finished calendar race,
//  1. builds the race fixture if the repo has none (src/data/races/<season>-<round>-race.json; the workflow
//     opens a pull request with it), unless a branch replays/fixture-<season>-<round> already holds one;
//  2. builds the packed replay + telemetry (build-replay-pack.mjs) if the CDN lacks either file.
// Usage: node scripts/publish-replays.mjs <hosted keys file> <out dir> [<season>-<round> ...]
//   hosted keys file: the bucket's object keys, whitespace-separated ("None" when empty).
//   Optional <season>-<round> arguments limit the run to those races.
// Exits 1 after trying every race if any failed; files built before then are in <out dir>.
import './lib/resolve-ts.mjs';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const { F1_SEASONS } = await import('../src/data/calendars.ts');
const { roundWindow } = await import('../src/domain/calendar.ts');
const { findCircuit } = await import('../src/data/circuits.ts');
const { downloadCalendarRace } = await import('../src/data/races/download.ts');

/** After the weekend ends (local midnight after race day), give OpenF1 time to settle its data. */
const SETTLE_MS = 12 * 3600_000;

const [keysFile, outDir, ...only] = process.argv.slice(2);
if (!keysFile || !outDir || only.some((k) => !/^\d{4}-\d+$/.test(k))) {
  throw new Error('usage: publish-replays.mjs <hosted keys file> <out dir> [<season>-<round> ...]');
}
const hosted = new Set(readFileSync(keysFile, 'utf8').split(/\s+/).filter((k) => k && k !== 'None'));
mkdirSync(outDir, { recursive: true });

const pendingBranch = (key) =>
  execFileSync('git', ['ls-remote', '--heads', 'origin', `replays/fixture-${key}`], { encoding: 'utf8' }).trim() !== '';

const failed = [];
for (const { season, rounds } of F1_SEASONS) {
  for (const weekend of rounds) {
    const key = `${season}-${weekend.round}`;
    if (only.length && !only.includes(key)) continue;
    const timeZone = findCircuit(weekend.circuitId)?.timeZone;
    if (!timeZone || roundWindow(weekend, timeZone).endsAt + SETTLE_MS > Date.now()) continue;
    try {
      const fixture = `src/data/races/${key}-race.json`;
      if (!existsSync(fixture)) {
        if (pendingBranch(key)) {
          console.log(`${key}: fixture waiting in branch replays/fixture-${key}, skipped`);
          continue;
        }
        const race = await downloadCalendarRace(season, weekend.round);
        writeFileSync(fixture, JSON.stringify(race) + '\n');
        console.log(`${key}: built ${fixture} (${race.drivers.length} drivers)`);
      }
      if (hosted.has(`${key}-replay.bin`) && hosted.has(`${key}-telemetry.bin`)) continue;
      console.log(`${key}: building replay`);
      execFileSync(process.execPath, ['scripts/build-replay-pack.mjs', String(season), String(weekend.round), outDir, '--telemetry'], { stdio: 'inherit' });
    } catch (e) {
      console.error(`${key}: failed: ${e instanceof Error ? e.message : String(e)}`);
      failed.push(key);
    }
  }
}
if (failed.length) {
  console.error(`failed: ${failed.join(', ')}`);
  process.exit(1);
}
