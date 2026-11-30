/**
 * Geographic <-> scene-space conversion.
 *
 * The convention matches three.js SphereGeometry UV layout with an
 * equirectangular texture (u = 0 at longitude -180°, v = 1 at the north pole):
 *   lat 0, lon 0    -> +X
 *   lat 0, lon 90E  -> -Z
 *   north pole      -> +Y
 */
export interface LatLon {
  /** Degrees, -90..90 (north positive). */
  lat: number;
  /** Degrees, -180..180 (east positive). */
  lon: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

const DEG = Math.PI / 180;

export function latLonToVector3(lat: number, lon: number, radius = 1): Vec3 {
  const phi = lat * DEG;
  const lambda = lon * DEG;
  const c = Math.cos(phi);
  return {
    x: radius * c * Math.cos(lambda),
    y: radius * Math.sin(phi),
    z: -radius * c * Math.sin(lambda),
  };
}

export function vector3ToLatLon(v: Vec3): LatLon {
  const r = Math.hypot(v.x, v.y, v.z);
  if (r === 0) return { lat: 0, lon: 0 };
  return {
    lat: Math.asin(Math.max(-1, Math.min(1, v.y / r))) / DEG,
    lon: Math.atan2(-v.z, v.x) / DEG,
  };
}

/** Wraps any angle in degrees into [-180, 180). */
export function wrapLongitude(lon: number): number {
  return ((((lon + 180) % 360) + 360) % 360) - 180;
}

/** Signed shortest angular difference `to - from` in degrees, in [-180, 180). */
export function shortestLonDelta(from: number, to: number): number {
  return wrapLongitude(to - from);
}
