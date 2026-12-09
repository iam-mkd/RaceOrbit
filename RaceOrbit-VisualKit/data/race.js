/**
 * A completed race session as stored in a local fixture, and the metrics derived from it.
 * Pure: no DOM, no fetching. Definitions follow docs/SUITE-MILESTONES.md.
 */
/** Throws on a fixture this build cannot read. */
export function parseRaceFixture(raw) {
    const f = raw;
    const laps = f?.laps;
    if (!f ||
        f.schemaVersion !== 3 ||
        f.session !== 'race' ||
        !Array.isArray(f.drivers) ||
        !Array.isArray(f.classification) ||
        !Array.isArray(f.stints) ||
        !Array.isArray(f.pits) ||
        !Array.isArray(f.neutralised) ||
        !laps ||
        typeof laps !== 'object' ||
        !Object.values(laps).every((l) => Array.isArray(l?.times) && Array.isArray(l.starts) && Array.isArray(l.sectors) && Array.isArray(l.pitOut) && Array.isArray(l.deleted))) {
        throw new Error('Unsupported race data');
    }
    return f;
}
export const COMPOUND_LABEL = {
    SOFT: 'Soft',
    MEDIUM: 'Medium',
    HARD: 'Hard',
    INTERMEDIATE: 'Intermediate',
    WET: 'Wet',
    UNKNOWN: 'Unknown',
};
export function formatLapTime(seconds) {
    if (seconds == null || !Number.isFinite(seconds))
        return '—';
    const m = Math.floor(seconds / 60);
    return `${m}:${(seconds - m * 60).toFixed(3).padStart(6, '0')}`;
}
export function formatRaceTime(seconds) {
    const h = Math.floor(seconds / 3600);
    const rest = seconds - h * 3600;
    const m = Math.floor(rest / 60);
    return `${h}:${String(m).padStart(2, '0')}:${(rest - m * 60).toFixed(3).padStart(6, '0')}`;
}
/** The result column: winner's time, gap, lapped label, or the retirement state. */
export function resultLabel(row) {
    if (row.status === 'dsq')
        return 'DSQ';
    if (row.status === 'dns')
        return 'DNS';
    if (row.status === 'dnf')
        return `DNF · ${row.laps} laps`;
    if (row.gap === 0 && row.duration != null)
        return formatRaceTime(row.duration);
    if (typeof row.gap === 'number')
        return `+${row.gap.toFixed(3)} s`;
    return row.gap ? row.gap.replace(/LAPS?$/, (s) => s.toLowerCase()) : '—';
}
export function driverMap(race) {
    return new Map(race.drivers.map((d) => [d.number, d]));
}
export function isNeutralised(race, lap) {
    return race.neutralised.some((n) => lap >= n.startLap && lap <= n.endLap);
}
/** Why a lap is left out of comparable pace, or null when it counts. */
export function lapExclusion(race, driver, lap) {
    const own = race.laps[driver];
    if (own?.times[lap - 1] == null)
        return 'no time';
    if (own.deleted.includes(lap))
        return 'deleted';
    if (lap === 1)
        return 'opening lap';
    if (own.pitOut.includes(lap) || race.pits.some((p) => p.number === driver && p.lap === lap))
        return 'pit lap';
    if (isNeutralised(race, lap))
        return 'neutralised';
    return null;
}
/** Lap time when it passes the filter, else null. Index 0 = lap 1, over the full race distance. */
export function filteredLaps(race, driver, filter) {
    return Array.from({ length: race.totalLaps }, (_, i) => {
        const lap = i + 1;
        const time = race.laps[driver]?.times[i] ?? null;
        if (time == null)
            return null;
        if (filter === 'all')
            return time;
        if (filter === 'green')
            return isNeutralised(race, lap) || isDeleted(race, driver, lap) ? null : time;
        return lapExclusion(race, driver, lap) ? null : time;
    });
}
export function median(values) {
    if (values.length === 0)
        return null;
    const s = [...values].sort((a, b) => a - b);
    const m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
const isDeleted = (race, driver, lap) => race.laps[driver]?.deleted.includes(lap) ?? false;
/** A driver's quickest valid lap: timed and not deleted by race control. */
export function fastestLapOf(race, driver) {
    let best = null;
    race.laps[driver]?.times.forEach((t, i) => {
        if (t != null && !isDeleted(race, driver, i + 1) && (!best || t < best.time))
            best = { number: driver, lap: i + 1, time: t };
    });
    return best;
}
/** Quickest single valid lap of the race. */
export function fastestLap(race) {
    return race.drivers.reduce((best, d) => {
        const own = fastestLapOf(race, d.number);
        return own && (!best || own.time < best.time) ? own : best;
    }, null);
}
/** All drivers, ordered by fastest lap (drivers without a time last). */
export function paceTable(race) {
    return race.drivers
        .map((d) => {
        const comparable = filteredLaps(race, d.number, 'comparable').filter((t) => t != null);
        return { number: d.number, fastest: fastestLapOf(race, d.number), medianPace: median(comparable), comparableLaps: comparable.length };
    })
        .sort((a, b) => (a.fastest?.time ?? Infinity) - (b.fastest?.time ?? Infinity));
}
export const MIN_PAIRED_LAPS = 5;
export function pairedGap(race, a, b, filter) {
    const la = filteredLaps(race, a, filter);
    const lb = filteredLaps(race, b, filter);
    const diffs = [];
    let bothRan = 0;
    for (let i = 0; i < race.totalLaps; i++) {
        if (race.laps[a]?.times[i] != null && race.laps[b]?.times[i] != null)
            bothRan++;
        const x = la[i];
        const y = lb[i];
        if (x != null && y != null)
            diffs.push(x - y);
    }
    return { median: diffs.length < MIN_PAIRED_LAPS ? null : median(diffs), laps: diffs.length, excluded: bothRan - diffs.length };
}
export function stintsOf(race, driver) {
    return race.stints.filter((s) => s.number === driver).sort((a, b) => a.stint - b.stint);
}
export function stopsOf(race, driver) {
    return race.pits.filter((p) => p.number === driver).sort((a, b) => a.lap - b.lap);
}
/** Compounds either side of a stop, from the stints that end on / start after its lap. */
export function compoundChange(race, stop) {
    const stints = stintsOf(race, stop.number);
    const before = [...stints].reverse().find((s) => s.lapStart <= stop.lap);
    const after = stints.find((s) => s.lapStart > stop.lap);
    return { from: before?.compound ?? 'UNKNOWN', to: after?.compound ?? 'UNKNOWN' };
}
/** Observed window of each round of stops made by at least `min` drivers. */
export function pitWindows(race, min = 3) {
    const byRound = [];
    for (const d of race.drivers) {
        stopsOf(race, d.number).forEach((s, i) => (byRound[i] ??= []).push(s.lap));
    }
    const rank = (sorted, q) => sorted[Math.max(0, Math.ceil(q * sorted.length) - 1)];
    return byRound
        .map((laps, i) => {
        const s = [...laps].sort((a, b) => a - b);
        return { stop: i + 1, from: rank(s, 0.25), to: rank(s, 0.75), drivers: s.length };
    })
        .filter((w) => w.drivers >= min);
}
export function raceTimeline(race) {
    const name = (n) => driverMap(race).get(n)?.name ?? `Car ${n}`;
    const events = [];
    const firstStop = [...race.pits].sort((a, b) => a.lap - b.lap)[0];
    if (firstStop)
        events.push({ lap: firstStop.lap, text: `First pit stop: ${name(firstStop.number)}`, view: 'strategy' });
    for (const n of race.neutralised) {
        const label = n.kind === 'VSC' ? 'Virtual safety car' : n.kind === 'RED' ? 'Red flag' : 'Safety car';
        events.push({ lap: n.startLap, text: n.endLap > n.startLap ? `${label}, laps ${n.startLap}–${n.endLap}` : `${label}, lap ${n.startLap}` });
    }
    for (const row of race.classification) {
        if (row.status === 'dnf')
            events.push({ lap: row.laps + 1, text: `${name(row.number)} retires after ${row.laps} laps` });
    }
    const best = fastestLap(race);
    if (best)
        events.push({ lap: best.lap, text: `${name(best.number)} sets the fastest lap, ${formatLapTime(best.time)}`, view: 'pace' });
    const winner = race.classification.find((r) => r.position === 1);
    if (winner)
        events.push({ lap: race.totalLaps, text: `${name(winner.number)} takes the chequered flag` });
    return events.sort((a, b) => a.lap - b.lap);
}
/** When a car crossed the line at the end of `lap` (seconds after the session start), or null. */
export function lineCrossing(race, driver, lap) {
    const own = race.laps[driver];
    const next = own?.starts[lap];
    if (next != null)
        return next;
    // The last lap has no next start: its own start plus its time.
    const start = own?.starts[lap - 1];
    const time = own?.times[lap - 1];
    return start != null && time != null ? start + time : null;
}
/** Laps after the in-lap: the out-lap and one full lap, so the stop's loss has settled. */
export const STOP_GAP_LAPS_AFTER = 2;
/**
 * Observed gaps to the same opponents (the cars directly ahead and behind at the line before
 * the in-lap) before and after a stop. Measurements, not a strategy attribution.
 * Null when the stopping car's own crossings are missing.
 */
export function stopGaps(race, stop) {
    const beforeLap = stop.lap - 1;
    const afterLap = stop.lap + STOP_GAP_LAPS_AFTER;
    const own = lineCrossing(race, stop.number, beforeLap);
    if (beforeLap < 1 || own == null)
        return null;
    // Running order at the end of beforeLap: everyone who completed it, by crossing time.
    const crossed = race.drivers
        .map((d) => ({ number: d.number, t: lineCrossing(race, d.number, beforeLap) }))
        .filter((c) => c.t != null)
        .sort((a, b) => a.t - b.t);
    const at = crossed.findIndex((c) => c.number === stop.number);
    const neighbours = [
        { c: crossed[at - 1], side: 'ahead' },
        { c: crossed[at + 1], side: 'behind' },
    ];
    const ownAfter = lineCrossing(race, stop.number, afterLap);
    const neutral = race.neutralised.some((n) => n.startLap <= afterLap && n.endLap >= beforeLap);
    const rows = neighbours
        .filter((n) => n.c !== undefined)
        .map(({ c, side }) => {
        const theirAfter = lineCrossing(race, c.number, afterLap);
        const pitted = race.pits.some((p) => p.number === c.number && p.lap >= beforeLap && p.lap <= afterLap);
        const after = ownAfter != null && theirAfter != null ? ownAfter - theirAfter : null;
        const note = theirAfter == null && ownAfter != null ? 'opponent retired' : pitted ? 'opponent pitted' : neutral ? 'neutralised' : undefined;
        return { opponent: c.number, side, before: own - c.t, after, ...(note ? { note } : {}) };
    });
    return { beforeLap, afterLap, rows };
}
