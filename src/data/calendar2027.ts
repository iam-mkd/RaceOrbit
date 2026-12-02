import type { CalendarRound } from '../domain/calendar';

/**
 * Official 2027 FIA Formula One World Championship calendar (published 16 Sep 2026):
 * venues and weekend dates only (no session times). Entered by hand on 2026-12-02 from
 *   https://www.formula1.com/en/racing/2027 (rounds, countries, weekend dates)
 * and cross-checked against
 *   https://en.wikipedia.org/wiki/2027_Formula_One_World_Championship (circuits, race dates)
 *   https://www.madring.com/en/press-releases/gran-premio-nueva-fecha (Spanish GP stays at Madring).
 * Event names are plain text without sponsor titles. Las Vegas runs Thursday to Saturday.
 * Portimão and Istanbul Park return; Barcelona-Catalunya alternates with Spa and is absent. 24 rounds.
 */
type Row = [round: number, name: string, circuitId: string, startDate: string, endDate: string];

const ROWS: readonly Row[] = [
  [1, 'Bahrain Grand Prix', 'sakhir', '2027-03-12', '2027-03-14'],
  [2, 'Saudi Arabian Grand Prix', 'jeddah', '2027-03-19', '2027-03-21'],
  [3, 'Australian Grand Prix', 'albert-park', '2027-04-02', '2027-04-04'],
  [4, 'Japanese Grand Prix', 'suzuka', '2027-04-09', '2027-04-11'],
  [5, 'Chinese Grand Prix', 'shanghai', '2027-04-16', '2027-04-18'],
  [6, 'Miami Grand Prix', 'miami', '2027-04-30', '2027-05-02'],
  [7, 'Canadian Grand Prix', 'gilles-villeneuve', '2027-05-21', '2027-05-23'],
  [8, 'Monaco Grand Prix', 'monaco', '2027-06-04', '2027-06-06'],
  [9, 'Portuguese Grand Prix', 'portimao', '2027-06-18', '2027-06-20'],
  [10, 'British Grand Prix', 'silverstone', '2027-07-02', '2027-07-04'],
  [11, 'Austrian Grand Prix', 'red-bull-ring', '2027-07-09', '2027-07-11'],
  [12, 'Belgian Grand Prix', 'spa', '2027-07-23', '2027-07-25'],
  [13, 'Hungarian Grand Prix', 'hungaroring', '2027-07-30', '2027-08-01'],
  [14, 'Italian Grand Prix', 'monza', '2027-09-03', '2027-09-05'],
  [15, 'Spanish Grand Prix', 'madring', '2027-09-10', '2027-09-12'],
  [16, 'Azerbaijan Grand Prix', 'baku', '2027-09-24', '2027-09-26'],
  [17, 'Turkish Grand Prix', 'istanbul-park', '2027-10-01', '2027-10-03'],
  [18, 'Singapore Grand Prix', 'marina-bay', '2027-10-08', '2027-10-10'],
  [19, 'United States Grand Prix', 'cota', '2027-10-22', '2027-10-24'],
  [20, 'Mexico City Grand Prix', 'hermanos-rodriguez', '2027-10-29', '2027-10-31'],
  [21, 'São Paulo Grand Prix', 'interlagos', '2027-11-05', '2027-11-07'],
  [22, 'Las Vegas Grand Prix', 'las-vegas', '2027-11-18', '2027-11-20'],
  [23, 'Qatar Grand Prix', 'lusail', '2027-12-03', '2027-12-05'],
  [24, 'Abu Dhabi Grand Prix', 'yas-marina', '2027-12-10', '2027-12-12'],
];

export const F1_2027: readonly CalendarRound[] = ROWS.map(([round, name, circuitId, startDate, endDate]) => ({
  id: `f1-2027-r${round}`,
  championshipId: 'formula1',
  season: 2027,
  round,
  name,
  circuitId,
  startDate,
  endDate,
}));
