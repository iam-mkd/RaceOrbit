const load = async url => {
  const response = await fetch(new URL(url, import.meta.url));
  if (!response.ok) throw new Error(`Could not load ${url} (${response.status})`);
  return response.json();
};
const [{circuits, rounds}, qatar, ...fixtures] = await Promise.all([
  load('./calendar.json'), load('./qatar-replay.json'),
  ...Array.from({length:23}, (_,i) => load(`./races/2026-${i+1}-race.json`))
]);
export {circuits, rounds, qatar};
export const races = new Map(fixtures.map(race => [race.round,race]));
export const venues = new Map(circuits.map(circuit => [circuit.id,circuit]));
export const roundInfo = number => rounds[number-1];
export const raceName = number => roundInfo(number)?.[1] ?? `Round ${number}`;
export const raceCircuit = number => venues.get(roundInfo(number)?.[2]);
export const next = {circuit:'yas-marina', name:raceName(23), dates:'4–6 Dec', seconds:118740};
export const headlines = [
 ['Abu Dhabi post-season F1 test: Red Bull quickest while Ferrari suffers engine issue','yas-marina','8 Dec, 08:36 pm'],
 ['How the Miami GP leans into its identity with expanded Hard Rock Beach Club','miami','8 Dec, 07:45 pm'],
 ['F1 75 to be replicated with Milan season launch event for 2027','monza','8 Dec, 06:35 pm'],
 ['Ferrari paid the price for prioritising chassis development in F1 2026',null,'8 Dec, 05:41 pm'],
 ['McLaren plots away from F2 in junior programme overhaul for 2027',null,'8 Dec, 04:54 pm']
];
