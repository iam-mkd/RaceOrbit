// Parsers for OpenF1 race_control messages, shared by build-race-fixture.mjs and its tests.
// The API does not promise a chronological array, so both apply messages in time order.

const inTimeOrder = (control) => [...control].sort((x, y) => Date.parse(x.date) - Date.parse(y.date));

/**
 * Driver number -> set of laps whose time race control deleted (and did not reinstate), e.g.
 * "CAR 6 (HAD) TIME 1:28.157 DELETED - TRACK LIMITS AT TURN 10 LAP 19 19:32:00".
 */
export function deletedLapsFrom(control) {
  const deleted = new Map();
  for (const m of inTimeOrder(control)) {
    const hit = m.message.match(/^CAR (\d+) \(\w+\) (?:TIME \S+ |LAP )(DELETED|REINSTATED)\b.* LAP (\d+)\b/);
    if (!hit) continue;
    const [, car, action, lap] = hit;
    const set = deleted.get(Number(car)) ?? new Set();
    if (action === 'DELETED') set.add(Number(lap));
    else set.delete(Number(lap));
    deleted.set(Number(car), set);
  }
  return deleted;
}

/**
 * Neutralised periods: VSC / safety car from DEPLOYED to ENDING / IN THIS LAP; red flag until
 * the next track green. A VSC that becomes a safety car, or a red flag under a safety car,
 * closes the open period on its lap. A safety car deployed during a red flag (a safety-car
 * restart) does not end the red period: it starts when the track goes green.
 */
export function neutralisedPeriods(control, totalLaps) {
  const periods = [];
  let open = null;
  /** Safety car announced while the race is red-flagged; it takes over at the green. */
  let restartBehind = null;
  const close = (lap) => {
    if (open) periods.push({ ...open, endLap: Math.max(open.startLap, lap) });
    open = null;
  };
  // Some messages carry no lap number: use the last lap seen, so every boundary is numeric.
  let lastLap = 1;
  for (const raw of inTimeOrder(control)) {
    lastLap = Number.isInteger(raw.lap_number) ? raw.lap_number : lastLap;
    const m = { ...raw, lap_number: lastLap };
    const msg = m.message.toUpperCase();
    if (m.category === 'SafetyCar') {
      const kind = msg.includes('VIRTUAL') || msg.startsWith('VSC') ? 'VSC' : 'SC';
      if (msg.includes('DEPLOYED')) {
        if (open?.kind === 'RED') restartBehind = kind;
        else {
          close(m.lap_number);
          open = { kind, startLap: m.lap_number };
        }
      } else if (msg.includes('ENDING') || msg.includes('IN THIS LAP')) {
        if (open?.kind === 'RED') restartBehind = null;
        else close(m.lap_number);
      }
    } else if (m.category === 'Flag' && m.flag === 'RED') {
      close(m.lap_number);
      restartBehind = null;
      open = { kind: 'RED', startLap: m.lap_number };
    } else if (open?.kind === 'RED' && m.category === 'Flag' && m.flag === 'GREEN' && m.scope === 'Track') {
      close(m.lap_number);
      if (restartBehind) open = { kind: restartBehind, startLap: m.lap_number };
      restartBehind = null;
    }
  }
  close(totalLaps);
  return periods;
}
