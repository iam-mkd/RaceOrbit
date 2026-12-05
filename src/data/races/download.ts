import { roundWindow } from '../../domain/calendar';
import type { RaceFixture } from '../../domain/race';
import { F1_SEASONS } from '../calendars';
import { findCircuit } from '../circuits';
import { downloadRace, OpenF1Error, openF1Getter, type OpenF1Get } from '../openf1';

/** Per request: a car's location or telemetry for a whole race is a few MB. */
const TIMEOUT_MS = 60_000;

/** Downloads a calendar round's race from OpenF1, matched to the round's weekend. */
export async function downloadCalendarRace(season: number, round: number): Promise<RaceFixture> {
  const weekend = F1_SEASONS.find((s) => s.season === season)?.rounds.find((r) => r.round === round);
  const timeZone = weekend && findCircuit(weekend.circuitId)?.timeZone;
  if (!weekend || !timeZone) throw new OpenF1Error('unavailable', 'This round is not in the calendar.');
  return downloadRace(appOpenF1Get(), season, round, roundWindow(weekend, timeZone));
}

/**
 * OpenF1 GET for this app. OpenF1 allows cross-origin requests and gzips its replies, so the webview
 * fetches it directly (allowed in tauri.conf.json's connect-src). Not through the Tauri HTTP plugin:
 * it hands the body over IPC in small chunks, and a car's location trace then takes over a minute.
 */
export function appOpenF1Get(): OpenF1Get {
  return openF1Getter((url) => fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) }));
}
