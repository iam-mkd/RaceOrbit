/**
 * Replay of a finished race: compact time series downloaded on demand, and the state of the race
 * at a replay time. Times are seconds after the session start (the base of RaceFixture laps.starts).
 * Pure: no DOM, no fetching.
 */
import { lineCrossing, stintsOf } from './race.js';
/** Index of the last sample at or before `x`, or -1. `t` is ascending. */
export function indexAt(t, x) {
    let lo = 0;
    let hi = t.length - 1;
    let found = -1;
    while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (t[mid] <= x) {
            found = mid;
            lo = mid + 1;
        }
        else
            hi = mid - 1;
    }
    return found;
}
/** Samples further apart than this are a gap in the data: nothing is drawn in between. */
export const MAX_SAMPLE_GAP_S = 3;
/** Interpolated map position at `time`, or null outside the trace or inside a gap. */
export function locationAt(trace, time) {
    if (!trace)
        return null;
    const i = indexAt(trace.t, time);
    if (i < 0 || i >= trace.t.length - 1)
        return null;
    const t0 = trace.t[i];
    const t1 = trace.t[i + 1];
    if (t1 - t0 > MAX_SAMPLE_GAP_S)
        return null;
    const f = t1 > t0 ? (time - t0) / (t1 - t0) : 0;
    return { x: trace.x[i] + (trace.x[i + 1] - trace.x[i]) * f, y: trace.y[i] + (trace.y[i + 1] - trace.y[i]) * f };
}
/** The latest telemetry sample at `time` (no interpolation), or null when stale or absent. */
export function telemetryAt(trace, time) {
    if (!trace)
        return null;
    const i = indexAt(trace.t, time);
    if (i < 0 || time - trace.t[i] > MAX_SAMPLE_GAP_S)
        return null;
    return {
        speed: trace.speed[i],
        throttle: trace.throttle[i],
        brake: trace.brake[i] > 0,
        gear: trace.gear[i],
        rpm: trace.rpm[i],
        drs: DRS_OPEN.has(trace.drs[i]),
    };
}
const DRS_OPEN = new Set([10, 12, 14]);
/** Pit-lane time assumed when a stop has none recorded. */
const PIT_LANE_S = 22;
/** First and last replay times: the start of lap 1 (or shortly before lap 2) to just after the flag. */
export function replayRange(race) {
    const starts = [];
    const ends = [];
    for (const d of race.drivers) {
        const own = race.laps[d.number];
        if (!own)
            continue;
        const first = own.starts[0] ?? (own.starts[1] != null && own.times[0] != null ? own.starts[1] - own.times[0] : null);
        if (first != null)
            starts.push(first);
        const end = lineCrossing(race, d.number, own.times.length);
        if (end != null)
            ends.push(end);
    }
    const start = starts.length ? Math.min(...starts) : 0;
    return { start, end: ends.length ? Math.max(...ends) + 30 : start };
}
/** Lap a car is on at `time` (1-based), or 0 before its lap 1, capped at its last lap. */
export function lapAt(race, driver, time) {
    const own = race.laps[driver];
    if (!own)
        return 0;
    let lap = 0;
    own.starts.forEach((s, i) => {
        if (s != null && s <= time)
            lap = i + 1;
    });
    // Lap 1 often has no start time: a car on track before lap 2 is on lap 1.
    if (lap === 0 && own.starts[1] != null && own.times[0] != null && time >= own.starts[1] - own.times[0])
        lap = 1;
    return lap;
}
/** Laps completed when `time` is reached by the leader (the highest lap any car is on). */
export function leaderLapAt(race, time) {
    return Math.max(0, ...race.drivers.map((d) => lapAt(race, d.number, time)));
}
/** Track status from the race's neutralised laps on the leader's lap, and the flag. */
export function trackStatusAt(race, time) {
    const winner = race.classification.find((r) => r.position === 1);
    const flag = winner ? lineCrossing(race, winner.number, race.totalLaps) : null;
    if (flag != null && time >= flag)
        return 'chequered';
    const lap = leaderLapAt(race, time);
    return race.neutralised.find((n) => lap >= n.startLap && lap <= n.endLap)?.kind ?? 'green';
}
/** Tyre on a car at `lap`: compound and age in laps (null when unknown). */
export function tyreAt(race, driver, lap) {
    const stint = stintsOf(race, driver).find((s) => lap >= s.lapStart && lap <= s.lapEnd);
    if (!stint)
        return null;
    return { compound: stint.compound, age: stint.tyreAge != null ? stint.tyreAge + lap - stint.lapStart : null };
}
/** Every car at `time`, in running order (cars without a position last, by number). */
export function raceStateAt(race, data, time) {
    const leaderLap = leaderLapAt(race, time);
    return race.drivers
        .map((d) => {
        const pos = data.positions[d.number];
        const pi = pos ? indexAt(pos.t, time) : -1;
        const iv = data.intervals[d.number];
        const ii = iv ? indexAt(iv.t, time) : -1;
        const num = (v) => (v == null || Number.isNaN(v) ? null : v);
        const lap = lapAt(race, d.number, time);
        const result = race.classification.find((r) => r.number === d.number);
        // Out: a non-starter from the start; a retirement two minutes after its last full lap ended,
        // or (end unknown, e.g. out on lap 1) once the leader has completed the lap after it.
        const lastCrossing = result && result.laps > 0 ? lineCrossing(race, d.number, result.laps) : null;
        const retired = !!result &&
            result.status !== 'finished' &&
            (result.status === 'dns' || (lastCrossing != null ? time > lastCrossing + 120 : leaderLap > result.laps + 1));
        // The timing line sits about midway along the pit lane: a car is in it for about half its
        // pit-lane time either side of crossing the line at the end of the stop's lap.
        const inPit = race.pits.some((p) => {
            if (p.number !== d.number || (p.lap !== lap && p.lap !== lap - 1))
                return false;
            const crossing = lineCrossing(race, d.number, p.lap);
            return crossing != null && Math.abs(time - crossing) < (p.lane ?? PIT_LANE_S) / 2;
        });
        return {
            number: d.number,
            position: pi >= 0 ? pos.position[pi] : null,
            lap,
            gap: ii >= 0 ? num(iv.gap[ii]) : null,
            interval: ii >= 0 ? num(iv.interval[ii]) : null,
            lapsDown: ii >= 0 ? iv.lapsDown[ii] : 0,
            tyre: tyreAt(race, d.number, Math.max(1, lap)),
            inPit,
            retired,
        };
    })
        .sort((a, b) => (a.position ?? 99) - (b.position ?? 99) || a.number - b.number);
}
/** Cars within `within` seconds of the car ahead, on the same lap, not in the pit lane. */
export function battlesAt(state, within = 1) {
    const battles = [];
    for (let i = 1; i < state.length; i++) {
        const a = state[i - 1];
        const b = state[i];
        if (b.interval != null && b.interval < within && !b.lapsDown && !a.inPit && !b.inPit && !a.retired && !b.retired) {
            battles.push({ ahead: a.number, behind: b.number, interval: b.interval });
        }
    }
    return battles;
}
/** The latest weather reading at `time`, or the first one before it starts. */
export function weatherAt(samples, time) {
    const i = indexAt(samples.map((s) => s.t), time);
    return samples[Math.max(0, i)] ?? null;
}
