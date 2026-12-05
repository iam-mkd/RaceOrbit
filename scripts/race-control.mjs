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
 * Neutralised periods: VSC / safety car from DEPLOYED to ENDING / IN THIS LAP, red flag until
 * the next track green. A new period (a VSC that becomes a safety car, a red flag under the
 * safety car, a safety-car restart after a red flag) closes the open one on its lap.
 */
export function neutralisedPeriods(control, totalLaps) {
  const periods = [];
  let open = null;
  const close = (lap) => {
    if (open) periods.push({ ...open, endLap: Math.max(open.startLap, lap) });
    open = null;
  };
  for (const m of inTimeOrder(control)) {
    const msg = m.message.toUpperCase();
    if (m.category === 'SafetyCar') {
      const kind = msg.includes('VIRTUAL') || msg.startsWith('VSC') ? 'VSC' : 'SC';
      if (msg.includes('DEPLOYED')) {
        close(m.lap_number);
        open = { kind, startLap: m.lap_number };
      } else if (open && open.kind !== 'RED' && (msg.includes('ENDING') || msg.includes('IN THIS LAP'))) close(m.lap_number);
    } else if (m.category === 'Flag' && m.flag === 'RED') {
      close(m.lap_number);
      open = { kind: 'RED', startLap: m.lap_number };
    } else if (open?.kind === 'RED' && m.category === 'Flag' && m.flag === 'GREEN' && m.scope === 'Track') {
      close(m.lap_number);
    }
  }
  close(totalLaps);
  return periods;
}
