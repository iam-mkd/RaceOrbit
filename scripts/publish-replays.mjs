// Weekly job (.github/workflows/replays.yml): for every finished calendar race,
//  1. builds the race fixture if the repo has none (src/data/races/<season>-<round>-race.json; the workflow
//     opens a pull request with it), unless a branch replays/fixture-<season>-<round> already holds one:
//     then that copy is used for step 2 and removed again, so no second pull request is opened;
//  2. builds the packed replay + telemetry (build-replay-pack.mjs) if the CDN lacks either file, and uploads
//     them right away when BUCKET and R2_ENDPOINT are set (AWS CLI, R2 keys in the AWS_* variables).
// Usage: node scripts/publish-replays.mjs <hosted keys file> <out dir> [<season>-<round> ...]
//   hosted keys file: the bucket's object keys, whitespace-separated ("None" when empty).
//   Optional <season>-<round> arguments limit the run to those races.
// Exits 1 after trying every race if any failed; the others are uploaded by then.
import './lib/resolve-ts.mjs';
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';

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

const { BUCKET, R2_ENDPOINT, REPLAY_BASE_URL, GITHUB_STEP_SUMMARY } = process.env;

/** Uploads a built .bin.br as the .bin the app fetches: brotli-encoded, cached for a year. */
function upload(name) {
  if (!BUCKET || !R2_ENDPOINT) return;
  execFileSync('aws', ['s3', 'cp', `${outDir}/${name}.br`, `s3://${BUCKET}/${name}`, '--endpoint-url', R2_ENDPOINT,
    '--content-encoding', 'br', '--content-type', 'application/octet-stream', '--cache-control', 'public, max-age=31536000, immutable'], { stdio: 'inherit' });
  if (GITHUB_STEP_SUMMARY) appendFileSync(GITHUB_STEP_SUMMARY, `uploaded ${REPLAY_BASE_URL ?? ''}/${name}\n`);
}

const pendingBranch = (key) =>
  execFileSync('git', ['ls-remote', '--heads', 'origin', `replays/fixture-${key}`], { encoding: 'utf8' }).trim() !== '';

/** The fixture from its pending branch, written to `path` (the branch holds only that change). */
function borrowFixture(key, path) {
  execFileSync('git', ['fetch', '--quiet', '--depth=1', 'origin', `replays/fixture-${key}`]);
  writeFileSync(path, execFileSync('git', ['show', `FETCH_HEAD:${path}`], { encoding: 'utf8' }));
}

const failed = [];
for (const { season, rounds } of F1_SEASONS) {
  for (const weekend of rounds) {
    const key = `${season}-${weekend.round}`;
    if (only.length && !only.includes(key)) continue;
    const timeZone = findCircuit(weekend.circuitId)?.timeZone;
    if (!timeZone || roundWindow(weekend, timeZone).endsAt + SETTLE_MS > Date.now()) continue;
    const fixture = `src/data/races/${key}-race.json`;
    let borrowed = false;
    try {
      if (!existsSync(fixture)) {
        if (pendingBranch(key)) {
          // Not merged yet: build missing packs from the branch's copy.
          borrowFixture(key, fixture);
          borrowed = true;
          console.log(`${key}: using the fixture waiting in branch replays/fixture-${key}`);
        } else {
          const race = await downloadCalendarRace(season, weekend.round);
          writeFileSync(fixture, JSON.stringify(race) + '\n');
          console.log(`${key}: built ${fixture} (${race.drivers.length} drivers)`);
        }
      }
      if (hosted.has(`${key}-replay.bin`) && hosted.has(`${key}-telemetry.bin`)) continue;
      console.log(`${key}: building replay`);
      execFileSync(process.execPath, ['scripts/build-replay-pack.mjs', String(season), String(weekend.round), outDir, '--telemetry'], { stdio: 'inherit' });
      upload(`${key}-replay.bin`);
      upload(`${key}-telemetry.bin`);
    } catch (e) {
      console.error(`${key}: failed: ${e instanceof Error ? e.message : String(e)}`);
      failed.push(key);
    } finally {
      if (borrowed) unlinkSync(fixture);
    }
  }
}
if (failed.length) {
  console.error(`failed: ${failed.join(', ')}`);
  process.exit(1);
}
