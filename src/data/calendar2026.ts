import type { CalendarRound, DroppedRound } from '../domain/calendar';

/**
 * Official 2026 FIA Formula One World Championship calendar: venues and weekend
 * dates only (no session times). Entered by hand on 2026-11-28 from
 *   https://www.formula1.com/en/racing/2026 (rounds, names, weekend dates)
 * and cross-checked against
 *   https://en.wikipedia.org/wiki/2026_Formula_One_World_Championship (circuits, race dates).
 * Event names are plain text without sponsor titles.
 *
 * Changes during the season: the Saudi Arabian Grand Prix was cancelled and the
 * Bahrain Grand Prix was postponed and run at Sepang (round 16), both because
 * of the 2026 Middle East conflict. 23 rounds.
 */
type Row = [round: number, name: string, circuitId: string, startDate: string, endDate: string, note?: string];

const ROWS: readonly Row[] = [
  [1, 'Australian Grand Prix', 'albert-park', '2026-03-06', '2026-03-08'],
  [2, 'Chinese Grand Prix', 'shanghai', '2026-03-13', '2026-03-15'],
  [3, 'Japanese Grand Prix', 'suzuka', '2026-03-27', '2026-03-29'],
  [4, 'Miami Grand Prix', 'miami', '2026-05-01', '2026-05-03'],
  [5, 'Canadian Grand Prix', 'gilles-villeneuve', '2026-05-22', '2026-05-24'],
  [6, 'Monaco Grand Prix', 'monaco', '2026-06-05', '2026-06-07'],
  [7, 'Barcelona-Catalunya Grand Prix', 'catalunya', '2026-06-12', '2026-06-14'],
  [8, 'Austrian Grand Prix', 'red-bull-ring', '2026-06-26', '2026-06-28'],
  [9, 'British Grand Prix', 'silverstone', '2026-07-03', '2026-07-05'],
  [10, 'Belgian Grand Prix', 'spa', '2026-07-17', '2026-07-19'],
  [11, 'Hungarian Grand Prix', 'hungaroring', '2026-07-24', '2026-07-26'],
  [12, 'Dutch Grand Prix', 'zandvoort', '2026-08-21', '2026-08-23'],
  [13, 'Italian Grand Prix', 'monza', '2026-09-04', '2026-09-06'],
  [14, 'Spanish Grand Prix', 'madring', '2026-09-11', '2026-09-13'],
  [15, 'Azerbaijan Grand Prix', 'baku', '2026-09-24', '2026-09-26'],
  [16, 'Bahrain Grand Prix', 'sepang', '2026-10-02', '2026-10-04', 'Relocated from Bahrain to Sepang, Malaysia'],
  [17, 'Singapore Grand Prix', 'marina-bay', '2026-10-09', '2026-10-11'],
  [18, 'United States Grand Prix', 'cota', '2026-10-23', '2026-10-25'],
  [19, 'Mexico City Grand Prix', 'hermanos-rodriguez', '2026-10-30', '2026-11-01'],
  [20, 'São Paulo Grand Prix', 'interlagos', '2026-11-06', '2026-11-08'],
  [21, 'Las Vegas Grand Prix', 'las-vegas', '2026-11-19', '2026-11-21'],
  [22, 'Qatar Grand Prix', 'lusail', '2026-11-27', '2026-11-29'],
  [23, 'Abu Dhabi Grand Prix', 'yas-marina', '2026-12-04', '2026-12-06'],
];

/**
 * Original April weekends that did not take place (checked 2026-11-28 against
 * the Wikipedia season article above; weekend dates as originally published).
 */
export const F1_2026_DROPPED: readonly DroppedRound[] = [
  {
    circuitId: 'sakhir',
    name: 'Bahrain Grand Prix',
    startDate: '2026-04-10',
    endDate: '2026-04-12',
    status: 'relocated',
    detail: 'Postponed and run at Sepang, Malaysia, on 2–4 Oct',
  },
  {
    circuitId: 'jeddah',
    name: 'Saudi Arabian Grand Prix',
    startDate: '2026-04-17',
    endDate: '2026-04-19',
    status: 'cancelled',
    detail: 'Cancelled because of the 2026 Middle East conflict',
  },
];

export const F1_2026: readonly CalendarRound[] = ROWS.map(([round, name, circuitId, startDate, endDate, note]) => ({
  id: `f1-2026-r${round}`,
  championshipId: 'formula1',
  season: 2026,
  round,
  name,
  circuitId,
  startDate,
  endDate,
  ...(note ? { note } : {}),
}));
