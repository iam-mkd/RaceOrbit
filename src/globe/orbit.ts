import { latLonToVector3, shortestLonDelta, wrapLongitude, type LatLon, type Vec3 } from '../geo/coords';

export interface OrbitLimits {
  minDistance: number;
  maxDistance: number;
  maxLatitude: number;
}

export interface OrbitFrameOptions {
  /** Keep coasting after a drag is released. */
  inertia: boolean;
  /** Exponential approach rate (1/s). Higher = snappier. */
  smoothing: number;
  /** Short, direct travel instead of the cinematic glide. */
  reducedMotion: boolean;
}

export const DEFAULT_LIMITS: OrbitLimits = { minDistance: 1.35, maxDistance: 7, maxLatitude: 80 };

/** Seconds without input before the view glides back to the featured location. */
export const RETURN_HOME_DELAY = 6;
const INERTIA_DECAY = 4.5; // 1/s
const EPS = 1e-4;
const HOME_TOLERANCE = 0.05; // degrees

interface Travel {
  fromLat: number;
  fromLon: number;
  dLat: number;
  dLon: number;
  elapsed: number;
  duration: number;
}

/** Great-circle angle between two points, in degrees. */
function angularDistance(a: LatLon, b: LatLon): number {
  const d = Math.PI / 180;
  const cos =
    Math.sin(a.lat * d) * Math.sin(b.lat * d) +
    Math.cos(a.lat * d) * Math.cos(b.lat * d) * Math.cos((b.lon - a.lon) * d);
  return Math.acos(Math.max(-1, Math.min(1, cos))) / d;
}

/** Glide time grows with distance: ~1.2 s for a hop, ~3.5 s for half the globe. */
export function travelDuration(angleDeg: number, reducedMotion: boolean): number {
  if (reducedMotion) return 0.5;
  return 1.2 + (Math.min(angleDeg, 180) / 180) * 2.3;
}

/**
 * Frame-rate independent orbit model for a camera circling a globe at the origin.
 * The globe does not spin on its own: it rests, and travels to the "home"
 * location (the featured event) when one is set or when the user stops
 * interacting. Pure state + math: no DOM, no three.js, so it is unit-testable.
 */
export class GlobeOrbit {
  lat: number;
  lon: number;
  distance: number;
  targetLat: number;
  targetLon: number;
  targetDistance: number;

  private velLat = 0;
  private velLon = 0;
  private dragging = false;
  private idleTime = 0;
  private home: LatLon | null = null;
  private travel: Travel | null = null;
  private pendingTravel = false;
  private readonly limits: OrbitLimits;

  constructor(lat: number, lon: number, distance: number, limits: OrbitLimits = DEFAULT_LIMITS) {
    this.limits = limits;
    this.lat = this.targetLat = this.clampLat(lat);
    this.lon = this.targetLon = wrapLongitude(lon);
    this.distance = this.targetDistance = this.clampDistance(distance);
  }

  get isTravelling(): boolean {
    return this.travel !== null || this.pendingTravel;
  }

  /**
   * Sets (or clears) the featured location. A new location starts the glide
   * on the next frame; the view then rests there.
   */
  setHome(home: LatLon | null): void {
    const changed =
      (home === null) !== (this.home === null) ||
      (home !== null && this.home !== null && (home.lat !== this.home.lat || home.lon !== this.home.lon));
    this.home = home ? { lat: this.clampLat(home.lat), lon: wrapLongitude(home.lon) } : null;
    if (!changed) return;
    this.travel = null;
    this.pendingTravel = this.home !== null && !this.dragging;
  }

  beginDrag(): void {
    this.dragging = true;
    this.velLat = this.velLon = 0;
    this.travel = null;
    this.pendingTravel = false;
    this.idleTime = 0;
  }

  /**
   * Moves the view by a pointer delta. `dt` is the time since the previous
   * move event and is used to estimate release velocity.
   */
  dragBy(dxPx: number, dyPx: number, viewportHeightPx: number, dt: number): void {
    // Degrees per pixel shrink as the camera nears the surface.
    const k = ((this.targetDistance - 1) * 40) / Math.max(1, viewportHeightPx);
    const dLon = -dxPx * k;
    const dLat = dyPx * k;
    this.targetLon = wrapLongitude(this.targetLon + dLon);
    this.targetLat = this.clampLat(this.targetLat + dLat);
    if (dt > 0) {
      // Low-pass the velocity so a single jittery event doesn't fling the globe.
      const a = Math.min(1, dt * 20);
      this.velLon += (dLon / dt - this.velLon) * a;
      this.velLat += (dLat / dt - this.velLat) * a;
    }
    this.idleTime = 0;
  }

  endDrag(): void {
    this.dragging = false;
    this.idleTime = 0;
  }

  /** Wheel/pinch zoom; positive delta zooms out. Does not interrupt travel. */
  zoomBy(delta: number): void {
    this.targetDistance = this.clampDistance(this.targetDistance * Math.exp(delta * 0.0012));
  }

  /** Immediate smooth move to a point (e.g. a circuit the user clicked). */
  focus(lat: number, lon: number, distance?: number): void {
    this.targetLat = this.clampLat(lat);
    this.targetLon = wrapLongitude(lon);
    if (distance !== undefined) this.targetDistance = this.clampDistance(distance);
    this.velLat = this.velLon = 0;
    this.travel = null;
    this.pendingTravel = false;
    this.idleTime = 0;
  }

  /**
   * Advances the model by `dt` seconds. Returns true while anything is still
   * moving, so on-demand rendering knows to request another frame.
   */
  update(dt: number, opts: OrbitFrameOptions): boolean {
    if (dt <= 0) return false;
    this.idleTime += dt;

    if (!this.dragging) {
      this.applyInertia(dt, opts.inertia);

      const coasting = this.velLon !== 0 || this.velLat !== 0;
      if (this.home && !this.travel && !coasting) {
        const away = angularDistance({ lat: this.targetLat, lon: this.targetLon }, this.home) > HOME_TOLERANCE;
        if (away && (this.pendingTravel || this.idleTime > RETURN_HOME_DELAY)) this.startTravel(opts.reducedMotion);
        else if (!away) this.pendingTravel = false;
      }
      if (this.travel) this.stepTravel(dt);
    }

    const a = 1 - Math.exp(-opts.smoothing * dt);
    const dLon = shortestLonDelta(this.lon, this.targetLon);
    const dLat = this.targetLat - this.lat;
    const dDist = this.targetDistance - this.distance;
    this.lon = wrapLongitude(this.lon + dLon * a);
    this.lat += dLat * a;
    this.distance += dDist * a;

    const settling = Math.abs(dLon) > EPS || Math.abs(dLat) > EPS || Math.abs(dDist) > EPS;
    const coasting = this.velLon !== 0 || this.velLat !== 0;
    return settling || coasting || this.isTravelling || this.dragging;
  }

  cameraPosition(): Vec3 {
    return latLonToVector3(this.lat, this.lon, this.distance);
  }

  private applyInertia(dt: number, enabled: boolean): void {
    if (!enabled) {
      this.velLon = this.velLat = 0;
      return;
    }
    if (this.velLon === 0 && this.velLat === 0) return;
    // Integrate the exponentially decaying velocity exactly over dt.
    const f = (1 - Math.exp(-INERTIA_DECAY * dt)) / INERTIA_DECAY;
    this.targetLon = wrapLongitude(this.targetLon + this.velLon * f);
    this.targetLat = this.clampLat(this.targetLat + this.velLat * f);
    const decay = Math.exp(-INERTIA_DECAY * dt);
    this.velLon *= decay;
    this.velLat *= decay;
    if (Math.abs(this.velLon) < 0.01 && Math.abs(this.velLat) < 0.01) this.velLon = this.velLat = 0;
  }

  private startTravel(reducedMotion: boolean): void {
    const home = this.home!;
    const from = { lat: this.targetLat, lon: this.targetLon };
    this.travel = {
      fromLat: from.lat,
      fromLon: from.lon,
      dLat: home.lat - from.lat,
      dLon: shortestLonDelta(from.lon, home.lon),
      elapsed: 0,
      duration: travelDuration(angularDistance(from, home), reducedMotion),
    };
    this.pendingTravel = false;
  }

  private stepTravel(dt: number): void {
    const t = this.travel!;
    t.elapsed = Math.min(t.duration, t.elapsed + dt);
    const x = t.elapsed / t.duration;
    const eased = x * x * x * (x * (x * 6 - 15) + 10); // smootherstep: no jerk at either end
    this.targetLat = this.clampLat(t.fromLat + t.dLat * eased);
    this.targetLon = wrapLongitude(t.fromLon + t.dLon * eased);
    if (t.elapsed >= t.duration) {
      this.travel = null;
      this.idleTime = 0;
    }
  }

  private clampLat(lat: number): number {
    const m = this.limits.maxLatitude;
    return Math.max(-m, Math.min(m, lat));
  }

  private clampDistance(d: number): number {
    return Math.max(this.limits.minDistance, Math.min(this.limits.maxDistance, d));
  }
}
