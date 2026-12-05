import { fetch as tauriFetch } from '@tauri-apps/plugin-http';
import { roundWindow } from '../../domain/calendar';
import type { RaceFixture } from '../../domain/race';
import { isTauri } from '../../platform/windowVisibility';
import { F1_SEASONS } from '../calendars';
import { findCircuit } from '../circuits';
import { downloadRace, OPENF1_BASE, OPENF1_PROXY_PATH, OpenF1Error, openF1Getter, type OpenF1Get } from '../openf1';

/** Per request: a car's location or telemetry for a whole race is a few MB. */
const TIMEOUT_MS = 60_000;

/** Downloads a calendar round's race from OpenF1, matched to the round's weekend. */
export async function downloadCalendarRace(season: number, round: number): Promise<RaceFixture> {
  const weekend = F1_SEASONS.find((s) => s.season === season)?.rounds.find((r) => r.round === round);
  const timeZone = weekend && findCircuit(weekend.circuitId)?.timeZone;
  if (!weekend || !timeZone) throw new OpenF1Error('unavailable', 'This round is not in the calendar.');
  return downloadRace(appOpenF1Get(), season, round, roundWindow(weekend, timeZone));
}

/** OpenF1 GET for this app: through Rust in Tauri (scoped in capabilities/default.json), else the Vite proxy. */
export function appOpenF1Get(): OpenF1Get {
  const init = () => ({ signal: AbortSignal.timeout(TIMEOUT_MS) });
  return isTauri()
    ? openF1Getter((url) => tauriFetch(url, init()), OPENF1_BASE)
    : openF1Getter((url) => fetch(url, init()), `${OPENF1_PROXY_PATH}/v1`);
}
