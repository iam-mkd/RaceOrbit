import { wrapLongitude, type LatLon } from './coords';

const DEG = Math.PI / 180;
const J2000_MS = Date.UTC(2000, 0, 1, 12, 0, 0);
const DAY_MS = 86_400_000;

/**
 * Subsolar point (where the sun is at zenith) for a UTC instant.
 * Low-precision solar ephemeris (Astronomical Almanac approximation);
 * accurate to roughly 0.1–0.3° — far below what is visible on a globe.
 */
export function subsolarPoint(date: Date): LatLon {
  const n = (date.getTime() - J2000_MS) / DAY_MS;
  const L = 280.46 + 0.9856474 * n;
  const g = (357.528 + 0.9856003 * n) * DEG;
  const lambda = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * DEG;
  const epsilon = (23.439 - 0.0000004 * n) * DEG;

  const ra = Math.atan2(Math.cos(epsilon) * Math.sin(lambda), Math.cos(lambda)) / DEG;
  const dec = Math.asin(Math.sin(epsilon) * Math.sin(lambda)) / DEG;
  const gmst = 280.46061837 + 360.98564736629 * n;

  return { lat: dec, lon: wrapLongitude(ra - gmst) };
}
