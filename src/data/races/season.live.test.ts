/**
 * Network check, skipped unless OPENF1_LIVE=1: downloads every finished 2026 race through the app's
 * adapter (matched to the calendar weekend) and checks the data is complete enough for Race
 * Explorer and the replay. Run: OPENF1_LIVE=1 npx vitest run src/data/races/season.live.test.ts
 * Writes a summary to the console (neutralised periods, stops) for picking test races.
 */
import { describe, expect, it } from 'vitest';
import { roundWindow } from '../../domain/calendar';
import { replayRange } from '../../domain/replay';
import { F1_2026 } from '../calendar2026';
import { findCircuit } from '../circuits';
import { downloadRaceSession, openF1Getter, pickRaceSession } from '../openf1';

// The app's tsconfig has no Node types; vitest runs under Node.
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const live = env.OPENF1_LIVE === '1';
/** Optional comma-separated rounds to check, e.g. OPENF1_ROUNDS=4,5,9. */
const only = env.OPENF1_ROUNDS?.split(',').map(Number);
const get = openF1Getter(fetch);

describe.skipIf(!live)('2026 season on OpenF1', () => {
  it('has every finished race, complete', { timeout: 30 * 60_000 }, async () => {
    const sessions = await get('sessions?year=2026&session_name=Race');
    const finished = F1_2026.filter((r) => {
      const { endsAt } = roundWindow(r, findCircuit(r.circuitId)!.timeZone);
      return endsAt < Date.now() && (!only || only.includes(r.round));
    });
    const problems: string[] = [];
    for (const round of finished) {
      const tag = `R${round.round} ${round.name}`;
      try {
        const session = pickRaceSession(sessions, roundWindow(round, findCircuit(round.circuitId)!.timeZone));
        const race = await downloadRaceSession(get, Number(session.session_key), round.round);
        const winner = race.classification.find((c) => c.position === 1);
        const timed = Object.values(race.laps).reduce((n, l) => n + l.times.filter((t) => t != null).length, 0);
        const withStarts = Object.values(race.laps).reduce((n, l) => n + l.starts.filter((t) => t != null).length, 0);
        const { start, end } = replayRange(race);
        console.log(
          `${tag}: session ${race.providerSessionKey}, ${race.classification.length} classified, ${race.totalLaps} laps, ` +
            `${timed} timed / ${withStarts} with starts, ${race.pits.length} stops, ` +
            `neutralised ${race.neutralised.map((n) => `${n.kind} ${n.startLap}-${n.endLap}`).join(' ') || 'none'}, ` +
            `replay ${Math.round((end - start) / 60)} min`,
        );
        if (!winner) problems.push(`${tag}: no winner`);
        if (race.classification.length < 20) problems.push(`${tag}: ${race.classification.length} classified`);
        if (withStarts < timed * 0.9) problems.push(`${tag}: lap starts missing`);
        if (race.stints.length === 0) problems.push(`${tag}: no stints`);
      } catch (e) {
        problems.push(`${tag}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    console.log(problems.length ? `Problems:\n${problems.join('\n')}` : `All ${finished.length} finished races OK`);
    expect(problems).toEqual([]);
  });
});
