import { describe, expect, it } from 'vitest';
import { CATEGORY_LABEL } from '../domain/circuit';
import { TIMEZONE_LOCATIONS } from '../geo/timezones.generated';
import { CIRCUITS, findCircuit } from './circuits';

/**
 * Independent cross-check: the OpenStreetMap feature for each venue, from
 * Nominatim (checked 2026-11-27). OSM marks the facility rather than the
 * track centre, so agreement within 1 km is the bar.
 */
const OSM_CROSS_CHECK: Record<string, { lat: number; lon: number; osm: string }> = {
  silverstone: { lat: 52.0718116, lon: -1.0142991, osm: 'way/156355633' },
  monza: { lat: 45.6191059, lon: 9.282641, osm: 'node/2396618135' },
  spa: { lat: 50.4369331, lon: 5.970133, osm: 'way/234804574' },
  suzuka: { lat: 34.8436092, lon: 136.5342313, osm: 'way/775428456' },
  cota: { lat: 30.1356307, lon: -97.63662, osm: 'way/113586692' },
  interlagos: { lat: -23.7018189, lon: -46.696924, osm: 'relation/2560355' },
  lusail: { lat: 25.4896575, lon: 51.4528849, osm: 'way/152483594' },
  'ricardo-tormo': { lat: 39.4858132, lon: -0.6286386, osm: 'way/556951684' },
  // Added 2026-11-28 (Nominatim). Albert Park: the lake inside the circuit.
  'albert-park': { lat: -37.8459428, lon: 144.9694916, osm: 'relation/346429' },
  shanghai: { lat: 31.3399793, lon: 121.2195976, osm: 'way/156311798' },
  miami: { lat: 25.9574788, lon: -80.2378562, osm: 'way/1017340360' },
  'gilles-villeneuve': { lat: 45.5004087, lon: -73.527561, osm: 'way/1074327629' },
  monaco: { lat: 43.7333314, lon: 7.422466, osm: 'way/1081401615' },
  catalunya: { lat: 41.5687858, lon: 2.2574392, osm: 'way/1427313504' },
  'red-bull-ring': { lat: 47.2221313, lon: 14.7643164, osm: 'way/822592396' },
  hungaroring: { lat: 47.582649, lon: 19.2500236, osm: 'relation/3938368' },
  zandvoort: { lat: 52.3878103, lon: 4.5462646, osm: 'way/1313265363' },
  madring: { lat: 40.4785746, lon: -3.6226563, osm: 'way/1366550177' },
  baku: { lat: 40.372926, lon: 49.8529715, osm: 'way/822375068' },
  sepang: { lat: 2.75997, lon: 101.7369154, osm: 'way/144292569' },
  'marina-bay': { lat: 1.2912718, lon: 103.8642605, osm: 'way/686335807' },
  'hermanos-rodriguez': { lat: 19.4006653, lon: -99.0845652, osm: 'way/772754605' },
  'las-vegas': { lat: 36.110214, lon: -115.1616577, osm: 'way/233786564' },
  'yas-marina': { lat: 24.4722771, lon: 54.6058654, osm: 'relation/6941673' },
  sakhir: { lat: 26.0311459, lon: 50.5143663, osm: 'way/156351878' },
  jeddah: { lat: 21.6290462, lon: 39.1057679, osm: 'way/1359884760' },
  // Added 2026-12-02 (Nominatim search results).
  portimao: { lat: 37.2303635, lon: -8.6273516, osm: 'way/157850575' },
  'istanbul-park': { lat: 40.9572051, lon: 29.4128205, osm: 'way/468573613' },
};

/**
 * Large venues whose OSM raceway centroid sits further from the article point:
 * Madring (new 5.5 km semi-street layout) 1.6 km, Hermanos Rodríguez (inside the
 * Magdalena Mixhuca sports city) 1.03 km.
 */
const TOLERANCE_KM: Record<string, number> = { madring: 2, 'hermanos-rodriguez': 1.5 };

function haversineKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const d = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * d) / 2) ** 2 +
    Math.cos(a.lat * d) * Math.cos(b.lat * d) * Math.sin(((b.lon - a.lon) * d) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

describe('circuit dataset', () => {
  it('has every cross-checked circuit, with unique ids', () => {
    const ids = CIRCUITS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect([...ids].sort()).toEqual(Object.keys(OSM_CROSS_CHECK).sort());
  });

  it.each(CIRCUITS.map((c) => [c.id, c] as const))('%s: coordinates near OpenStreetMap', (id, c) => {
    const ref = OSM_CROSS_CHECK[id]!;
    expect(haversineKm(c, ref)).toBeLessThan(TOLERANCE_KM[id] ?? 1);
  });

  it.each(CIRCUITS.map((c) => [c.id, c] as const))("%s: time zone is valid and belongs to the circuit's country", (_id, c) => {
    expect(() => new Intl.DateTimeFormat('en', { timeZone: c.timeZone })).not.toThrow();
    expect(TIMEZONE_LOCATIONS[c.timeZone]?.[0]).toBe(c.countryCode);
  });

  it.each(CIRCUITS.map((c) => [c.id, c] as const))('%s: well-formed record with a cited source', (_id, c) => {
    expect(Math.abs(c.lat)).toBeLessThanOrEqual(90);
    expect(Math.abs(c.lon)).toBeLessThanOrEqual(180);
    expect(c.countryCode).toMatch(/^[A-Z]{2}$/);
    expect(c.name.length).toBeGreaterThan(0);
    expect(c.country.length).toBeGreaterThan(0);
    expect(c.source).toMatch(/^https:\/\/en\.wikipedia\.org\/wiki\/\S+$/);
    expect(c.categories.length).toBeGreaterThan(0);
    for (const cat of c.categories) expect(CATEGORY_LABEL).toHaveProperty(cat);
    expect(new Set(c.categories).size).toBe(c.categories.length);
  });

  it('puts hemispheres the right way round (sign conventions)', () => {
    expect(findCircuit('interlagos')!.lat).toBeLessThan(0); // south
    expect(findCircuit('cota')!.lon).toBeLessThan(0); // west
    expect(findCircuit('silverstone')!.lon).toBeLessThan(0); // just west of Greenwich
    expect(findCircuit('suzuka')!.lon).toBeGreaterThan(0); // east
  });

  it('findCircuit resolves ids and handles null / unknown', () => {
    expect(findCircuit('monza')?.country).toBe('Italy');
    expect(findCircuit(null)).toBeUndefined();
    expect(findCircuit('nope')).toBeUndefined();
  });
});
