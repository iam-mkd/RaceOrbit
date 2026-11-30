import { describe, expect, it } from 'vitest';
import { CIRCUITS } from '../data/circuits';
import { latLonToVector3 } from '../geo/coords';
import { horizonFacing, markerOpacity, pickMarker, PICK_MIN_FACING, type ScreenMarker } from './markers';

describe('horizonFacing', () => {
  const marker = latLonToVector3(0, 0); // +X

  it('is 1 when the camera is straight above the marker', () => {
    expect(horizonFacing(marker, { x: 4, y: 0, z: 0 })).toBeCloseTo(1, 9);
  });

  it('is negative when the marker is on the far side', () => {
    expect(horizonFacing(marker, { x: -4, y: 0, z: 0 })).toBeLessThan(0);
  });

  it('is zero exactly on the limb (camera ray tangent to the sphere)', () => {
    // From distance d, the tangent point sits at angle acos(1/d) from the sub-camera point.
    const d = 4;
    const a = Math.acos(1 / d);
    const limb = { x: Math.cos(a), y: Math.sin(a), z: 0 };
    expect(horizonFacing(limb, { x: d, y: 0, z: 0 })).toBeCloseTo(0, 9);
  });

  it('every circuit is visible from above it and hidden from its antipode', () => {
    for (const c of CIRCUITS) {
      const p = latLonToVector3(c.lat, c.lon);
      expect(horizonFacing(p, latLonToVector3(c.lat, c.lon, 3.2))).toBeCloseTo(1, 9);
      expect(horizonFacing(p, latLonToVector3(-c.lat, c.lon + 180, 3.2))).toBeLessThan(0);
    }
  });

  it('hides Suzuka and shows Silverstone when looking at Europe', () => {
    const cam = latLonToVector3(48, 5, 4.4);
    const facing = (id: string) => {
      const c = CIRCUITS.find((x) => x.id === id)!;
      return horizonFacing(latLonToVector3(c.lat, c.lon), cam);
    };
    expect(facing('silverstone')).toBeGreaterThan(PICK_MIN_FACING);
    expect(facing('suzuka')).toBeLessThan(0);
  });
});

describe('markerOpacity', () => {
  it('is 0 behind the globe, 1 well inside the limb, monotonic in between', () => {
    expect(markerOpacity(-0.5)).toBe(0);
    expect(markerOpacity(0)).toBe(0);
    expect(markerOpacity(0.5)).toBe(1);
    let prev = 0;
    for (let f = 0; f <= 0.12; f += 0.01) {
      const o = markerOpacity(f);
      expect(o).toBeGreaterThanOrEqual(prev);
      prev = o;
    }
  });
});

describe('pickMarker', () => {
  const markers: ScreenMarker[] = [
    { index: 0, x: 100, y: 100, facing: 0.9 },
    { index: 1, x: 110, y: 100, facing: 0.9 },
    { index: 2, x: 300, y: 300, facing: -0.4 }, // far side
    { index: 3, x: 500, y: 500, facing: 0.01 }, // on the limb
  ];

  it('returns the nearest marker within the radius', () => {
    expect(pickMarker(markers, 103, 100, 14)).toBe(0);
    expect(pickMarker(markers, 108, 101, 14)).toBe(1);
  });

  it('returns -1 when nothing is within the radius', () => {
    expect(pickMarker(markers, 200, 200, 14)).toBe(-1);
  });

  it('never picks a hidden or limb marker, even under the cursor', () => {
    expect(pickMarker(markers, 300, 300, 14)).toBe(-1);
    expect(pickMarker(markers, 500, 500, 14)).toBe(-1);
  });
});
