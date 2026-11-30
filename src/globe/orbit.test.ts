import { describe, expect, it } from 'vitest';
import { GlobeOrbit, RETURN_HOME_DELAY, travelDuration, type OrbitFrameOptions } from './orbit';

const opts: OrbitFrameOptions = { inertia: true, smoothing: 8, reducedMotion: false };

function run(orbit: GlobeOrbit, seconds: number, hz: number, o: OrbitFrameOptions = opts) {
  const dt = 1 / hz;
  for (let t = 0; t < seconds - 1e-9; t += dt) orbit.update(dt, o);
}

// India at night, featured event in Austin (COTA).
const INDIA = { lat: 21, lon: 78 };
const COTA = { lat: 30.1328, lon: -97.6411 };

describe('GlobeOrbit — no ambient spin', () => {
  it('rests in place when there is no featured location', () => {
    const o = new GlobeOrbit(INDIA.lat, INDIA.lon, 4.4);
    run(o, 30, 60);
    expect(o.lat).toBeCloseTo(INDIA.lat, 6);
    expect(o.lon).toBeCloseTo(INDIA.lon, 6);
    expect(o.update(1 / 60, opts)).toBe(false);
  });
});

describe('GlobeOrbit — travel to featured event', () => {
  it('glides from India to the US event, then stops there', () => {
    const o = new GlobeOrbit(INDIA.lat, INDIA.lon, 4.4);
    o.setHome(COTA);
    o.update(1 / 60, opts);
    expect(o.isTravelling).toBe(true);
    run(o, travelDuration(180, false) + 1.5, 60);
    expect(o.lat).toBeCloseTo(COTA.lat, 2);
    expect(o.lon).toBeCloseTo(COTA.lon, 2);
    expect(o.isTravelling).toBe(false);
    expect(o.update(1 / 60, opts)).toBe(false);
  });

  it('moves gradually (eased), not as a jump', () => {
    const o = new GlobeOrbit(INDIA.lat, INDIA.lon, 4.4);
    o.setHome(COTA);
    run(o, 0.1, 60);
    // 0.1 s into a ~3 s glide the view has barely left India.
    expect(Math.abs(o.lon - INDIA.lon)).toBeLessThan(2);
  });

  it('returns to the event after the user explores and lets go', () => {
    const o = new GlobeOrbit(COTA.lat, COTA.lon, 4.4);
    o.setHome(COTA);
    run(o, 1, 60);
    o.beginDrag();
    for (let i = 0; i < 30; i++) o.dragBy(-20, 0, 900, 1 / 60);
    o.endDrag();
    run(o, RETURN_HOME_DELAY - 0.5, 60);
    const awayLon = o.lon;
    expect(Math.abs(awayLon - COTA.lon)).toBeGreaterThan(10); // still where the user left it
    run(o, 6, 60);
    expect(o.lon).toBeCloseTo(COTA.lon, 2);
    expect(o.lat).toBeCloseTo(COTA.lat, 2);
  });

  it('a drag cancels an in-progress glide', () => {
    const o = new GlobeOrbit(INDIA.lat, INDIA.lon, 4.4);
    o.setHome(COTA);
    run(o, 0.5, 60);
    o.beginDrag();
    expect(o.isTravelling).toBe(false);
  });

  it('a new featured event starts a new glide immediately', () => {
    const o = new GlobeOrbit(COTA.lat, COTA.lon, 4.4);
    o.setHome(COTA);
    run(o, 2, 60);
    const suzuka = { lat: 34.8431, lon: 136.5407 };
    o.setHome(suzuka);
    run(o, travelDuration(180, false) + 1.5, 60);
    expect(o.lon).toBeCloseTo(suzuka.lon, 2);
  });

  it('takes the short way across the antimeridian', () => {
    const o = new GlobeOrbit(0, 170, 3);
    o.setHome({ lat: 0, lon: -170 });
    run(o, 0.5, 60);
    expect(o.lon > 170 || o.lon < -170).toBe(true);
  });

  it('reduced motion uses a short glide', () => {
    const o = new GlobeOrbit(INDIA.lat, INDIA.lon, 4.4);
    o.setHome(COTA);
    const reduced = { ...opts, reducedMotion: true, smoothing: 18 };
    run(o, 1.2, 60, reduced);
    expect(o.lon).toBeCloseTo(COTA.lon, 1);
  });

  it('glide is frame-rate independent (60 Hz vs 144 Hz)', () => {
    const a = new GlobeOrbit(INDIA.lat, INDIA.lon, 4.4);
    const b = new GlobeOrbit(INDIA.lat, INDIA.lon, 4.4);
    a.setHome(COTA);
    b.setHome(COTA);
    run(a, 1.5, 60);
    run(b, 1.5, 144);
    // Sampled mid-glide at peak speed (~96°/s): 1° ≈ 10 ms of motion, i.e. invisible.
    // The residual is the discretisation error of the follow-smoothing.
    expect(Math.abs(b.lon - a.lon)).toBeLessThan(1);
    expect(Math.abs(b.lat - a.lat)).toBeLessThan(1);
    // And both land on exactly the same spot.
    run(a, 3, 60);
    run(b, 3, 144);
    expect(b.lon).toBeCloseTo(a.lon, 3);
  });
});

describe('GlobeOrbit — direct input', () => {
  it('converges to a focus target', () => {
    const o = new GlobeOrbit(0, 0, 3.6);
    o.focus(34.84, 136.54, 2.2);
    run(o, 3, 60);
    expect(o.lat).toBeCloseTo(34.84, 2);
    expect(o.lon).toBeCloseTo(136.54, 2);
    expect(o.distance).toBeCloseTo(2.2, 2);
  });

  it('clamps latitude and zoom distance', () => {
    const o = new GlobeOrbit(0, 0, 3);
    o.focus(89, 0);
    expect(o.targetLat).toBe(80);
    for (let i = 0; i < 100; i++) o.zoomBy(-500);
    expect(o.targetDistance).toBe(1.35);
    for (let i = 0; i < 100; i++) o.zoomBy(500);
    expect(o.targetDistance).toBe(7);
  });

  it('coasts after a drag release with inertia and stops without it', () => {
    const withInertia = new GlobeOrbit(0, 0, 3);
    const without = new GlobeOrbit(0, 0, 3);
    for (const o of [withInertia, without]) {
      o.beginDrag();
      for (let i = 0; i < 10; i++) o.dragBy(-10, 0, 900, 1 / 60);
      o.endDrag();
    }
    const afterDrag = withInertia.targetLon;
    run(withInertia, 1, 60);
    run(without, 1, 60, { ...opts, inertia: false });
    expect(withInertia.targetLon).toBeGreaterThan(afterDrag + 1);
    expect(without.targetLon).toBeCloseTo(afterDrag, 5);
  });
});
