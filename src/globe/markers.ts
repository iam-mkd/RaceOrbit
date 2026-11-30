import type { Vec3 } from '../geo/coords';

/**
 * Marker math shared by the marker shader and CPU picking. Markers sit on the
 * unit sphere at the origin.
 */

/** Below this facing value a marker is treated as hidden (also not pickable). */
export const PICK_MIN_FACING = 0.05;
/** Facing over which a marker fades in at the limb (matches the shader). */
export const FADE_FACING = 0.12;

/**
 * Cosine of the angle between the marker's surface normal and the direction to
 * the camera. > 0: on the near side, above the marker's horizon; <= 0: behind
 * the globe or exactly on the limb.
 */
export function horizonFacing(marker: Vec3, camera: Vec3): number {
  const tx = camera.x - marker.x;
  const ty = camera.y - marker.y;
  const tz = camera.z - marker.z;
  const tLen = Math.hypot(tx, ty, tz);
  const mLen = Math.hypot(marker.x, marker.y, marker.z);
  if (tLen === 0 || mLen === 0) return 0;
  return (marker.x * tx + marker.y * ty + marker.z * tz) / (tLen * mLen);
}

/** 0 behind the globe, ramping to 1 just inside the limb (GLSL smoothstep). */
export function markerOpacity(facing: number): number {
  const t = Math.min(1, Math.max(0, facing / FADE_FACING));
  return t * t * (3 - 2 * t);
}

export interface ScreenMarker {
  index: number;
  x: number;
  y: number;
  facing: number;
}

/**
 * Index of the visible marker nearest to (x, y) within `radiusPx`, or -1.
 * Inputs are in CSS pixels.
 */
export function pickMarker(markers: readonly ScreenMarker[], x: number, y: number, radiusPx: number): number {
  let best = -1;
  let bestD2 = radiusPx * radiusPx;
  for (const m of markers) {
    if (m.facing < PICK_MIN_FACING) continue;
    const d2 = (m.x - x) ** 2 + (m.y - y) ** 2;
    if (d2 <= bestD2) {
      bestD2 = d2;
      best = m.index;
    }
  }
  return best;
}
