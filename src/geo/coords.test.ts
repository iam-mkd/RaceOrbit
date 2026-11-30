import { describe, expect, it } from 'vitest';
import { SphereGeometry } from 'three';
import {
  latLonToVector3,
  shortestLonDelta,
  vector3ToLatLon,
  wrapLongitude,
} from './coords';

describe('latLonToVector3', () => {
  it('maps cardinal points to the documented axes', () => {
    const close = (a: number, b: number) => expect(a).toBeCloseTo(b, 10);
    const eq0 = latLonToVector3(0, 0);
    close(eq0.x, 1); close(eq0.y, 0); close(eq0.z, 0);
    const east = latLonToVector3(0, 90);
    close(east.x, 0); close(east.z, -1);
    const pole = latLonToVector3(90, 0);
    close(pole.y, 1);
  });

  it('agrees with three.js SphereGeometry UV layout for every vertex', () => {
    // If this holds, a marker at (lat, lon) lands on the same texel the
    // equirectangular day texture shows for that location.
    const geo = new SphereGeometry(1, 36, 18);
    const pos = geo.getAttribute('position');
    const uv = geo.getAttribute('uv');
    for (let i = 0; i < pos.count; i++) {
      const lat = (uv.getY(i) - 0.5) * 180;
      const lon = uv.getX(i) * 360 - 180;
      const v = latLonToVector3(lat, lon);
      expect(v.x).toBeCloseTo(pos.getX(i), 6);
      expect(v.y).toBeCloseTo(pos.getY(i), 6);
      expect(v.z).toBeCloseTo(pos.getZ(i), 6);
    }
    geo.dispose();
  });

  it('round-trips through vector3ToLatLon', () => {
    // Silverstone, Suzuka, Interlagos, COTA
    const points = [
      [52.0786, -1.0169],
      [34.8431, 136.5407],
      [-23.7036, -46.6997],
      [30.1328, -97.6411],
    ] as const;
    for (const [lat, lon] of points) {
      const back = vector3ToLatLon(latLonToVector3(lat, lon, 2.5));
      expect(back.lat).toBeCloseTo(lat, 9);
      expect(back.lon).toBeCloseTo(lon, 9);
    }
  });
});

describe('longitude helpers', () => {
  it('wraps into [-180, 180)', () => {
    expect(wrapLongitude(190)).toBeCloseTo(-170);
    expect(wrapLongitude(-190)).toBeCloseTo(170);
    expect(wrapLongitude(540)).toBeCloseTo(-180);
    expect(wrapLongitude(0)).toBe(0);
  });

  it('takes the short way across the antimeridian', () => {
    expect(shortestLonDelta(170, -170)).toBeCloseTo(20);
    expect(shortestLonDelta(-170, 170)).toBeCloseTo(-20);
    expect(shortestLonDelta(10, 40)).toBeCloseTo(30);
  });
});
