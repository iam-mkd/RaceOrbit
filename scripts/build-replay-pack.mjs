// Builds one race's replay (src/data/openf1Replay.ts: car positions, running order, intervals, weather,
// radio; optionally every car's telemetry) from OpenF1 into one packed file the app fetches from the CDN,
// instead of every user making ~50 OpenF1 requests. Needs the race fixture (build-race-fixture.mjs) first.
// Run weekly for every finished race by scripts/publish-replays.mjs.
// Usage: node scripts/build-replay-pack.mjs <season> <round> <out dir> [--telemetry]
//   e.g. node scripts/build-replay-pack.mjs 2026 22 ../replays --telemetry
// File layout: src/data/replayPack.ts. Upload the .br files served as the .bin names with Content-Encoding: br.
// Writes <season>-<round>-replay.bin (+ .br) and, with --telemetry, <season>-<round>-telemetry.bin (+ .br).
import './lib/resolve-ts.mjs';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { brotliCompressSync, gzipSync, constants } from 'node:zlib';
import { isDeepStrictEqual } from 'node:util';

const { openF1Getter } = await import('../src/data/openf1.ts');
const { downloadReplay, downloadCarData } = await import('../src/data/openf1Replay.ts');
const { packReplay, unpackReplay } = await import('../src/data/replayPack.ts');

const [season, round, outDir] = process.argv.slice(2);
const telemetry = process.argv.includes('--telemetry');
if (!/^\d+$/.test(season ?? '') || !/^\d+$/.test(round ?? '') || !outDir) {
  throw new Error('usage: build-replay-pack.mjs <season> <round> <out dir> [--telemetry]');
}
const race = JSON.parse(readFileSync(`src/data/races/${season}-${round}-race.json`, 'utf8'));

/** fetch that counts the bytes OpenF1 sends (JSON text, before the app packs it). */
let received = 0;
const get = openF1Getter(async (url) => {
  const res = await fetch(url);
  const text = await res.text();
  received += text.length;
  return new Response(text, { status: res.status, headers: res.headers });
});

const mb = (n) => `${(n / 1e6).toFixed(2)} MB`;

function write(name, value) {
  const bin = packReplay(value);
  if (!isDeepStrictEqual(unpackReplay(bin.buffer), value)) throw new Error(`${name}: unpack(pack(x)) differs from x`);
  const br = brotliCompressSync(bin, { params: { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_SIZE_HINT]: bin.length } });
  writeFileSync(`${outDir}/${name}`, bin);
  writeFileSync(`${outDir}/${name}.br`, br);
  console.log(`${name}: ${mb(bin.length)} packed, ${mb(gzipSync(bin, { level: 9 }).length)} gzip, ${mb(br.length)} brotli (round trip ok)`);
}

mkdirSync(outDir, { recursive: true });
const t0 = performance.now();
const replay = await downloadReplay(get, race, (done, total) => process.stdout.write(`\rreplay ${done}/${total}`));
const t1 = performance.now();
console.log(`\nreplay download from OpenF1: ${((t1 - t0) / 1000).toFixed(0)} s, ${mb(received)} of JSON`);
replay.fetchedAt = '';
write(`${season}-${round}-replay.bin`, replay);

if (telemetry) {
  received = 0;
  const cars = {};
  for (const [i, d] of race.drivers.entries()) {
    process.stdout.write(`\rtelemetry ${i + 1}/${race.drivers.length}`);
    cars[d.number] = await downloadCarData(get, race, d.number);
  }
  console.log(`\ntelemetry download from OpenF1: ${((performance.now() - t1) / 1000).toFixed(0)} s, ${mb(received)} of JSON`);
  write(`${season}-${round}-telemetry.bin`, { season: race.season, round: race.round, providerSessionKey: race.providerSessionKey, cars });
}
