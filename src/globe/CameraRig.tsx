import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { subsolarPoint } from '../geo/sun';
import { locateFromSystem } from '../geo/userLocation';
import { useSettings } from '../state/settingsStore';
import { useFeaturedLocation } from '../state/featuredLocationStore';
import { useSelectedCircuit } from '../state/selectedCircuitStore';
import { findCircuit } from '../data/circuits';
import { GlobeOrbit } from './orbit';

const START_DISTANCE = 4.4;
/** Clicking a circuit zooms in to at most this distance (globe radii). */
const FOCUS_DISTANCE = 3.2;
const LINE_HEIGHT_PX = 16;

/**
 * Binds pointer/wheel input on the canvas to a GlobeOrbit model and drives
 * the camera from it every frame. In on-demand mode it requests frames only
 * while the model is still moving.
 */
export function CameraRig() {
  const camera = useThree((s) => s.camera);
  const element = useThree((s) => s.gl.domElement);
  const invalidate = useThree((s) => s.invalidate);
  const reducedMotion = useSettings((s) => s.reducedMotion);
  const featured = useFeaturedLocation((s) => s.featured);
  const selected = findCircuit(useSelectedCircuit((s) => s.selectedId));

  // This PC's country (offline, from the OS time zone): where the globe rests.
  const userHome = useMemo(() => locateFromSystem(), []);

  // Open on the user's country; if it can't be resolved, on the lit hemisphere.
  const orbit = useMemo(() => {
    if (userHome) return new GlobeOrbit(userHome.lat, userHome.lon, START_DISTANCE);
    const sun = subsolarPoint(new Date());
    return new GlobeOrbit(22, sun.lon + 35, START_DISTANCE);
  }, [userHome]);

  // No spin: the globe glides to a featured event while one is shown, and
  // otherwise rests on (and returns to) the user's country.
  // A clicked circuit takes over: fly there now and rest there while it is
  // selected. Clearing the selection glides back to the featured event / country.
  useEffect(() => {
    if (selected) orbit.focus(selected.lat, selected.lon, Math.min(orbit.targetDistance, FOCUS_DISTANCE));
    const home = selected ?? featured ?? userHome;
    orbit.setHome(home ? { lat: home.lat, lon: home.lon } : null);
    invalidate();
  }, [orbit, selected, featured, userHome, invalidate]);

  useEffect(() => {
    let pointerId: number | null = null;
    let lastX = 0;
    let lastY = 0;
    let lastT = 0;

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || pointerId !== null) return;
      pointerId = e.pointerId;
      element.setPointerCapture(e.pointerId);
      lastX = e.clientX;
      lastY = e.clientY;
      lastT = e.timeStamp;
      orbit.beginDrag();
      invalidate();
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      const dt = (e.timeStamp - lastT) / 1000;
      orbit.dragBy(e.clientX - lastX, e.clientY - lastY, element.clientHeight, dt);
      lastX = e.clientX;
      lastY = e.clientY;
      lastT = e.timeStamp;
      invalidate();
    };
    const onUp = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      pointerId = null;
      if (element.hasPointerCapture(e.pointerId)) element.releasePointerCapture(e.pointerId);
      orbit.endDrag();
      invalidate();
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const scale = e.deltaMode === 1 ? LINE_HEIGHT_PX : e.deltaMode === 2 ? element.clientHeight : 1;
      orbit.zoomBy(e.deltaY * scale);
      invalidate();
    };

    element.addEventListener('pointerdown', onDown);
    element.addEventListener('pointermove', onMove);
    element.addEventListener('pointerup', onUp);
    element.addEventListener('pointercancel', onUp);
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      element.removeEventListener('pointerdown', onDown);
      element.removeEventListener('pointermove', onMove);
      element.removeEventListener('pointerup', onUp);
      element.removeEventListener('pointercancel', onUp);
      element.removeEventListener('wheel', onWheel);
    };
  }, [element, orbit, invalidate]);

  useFrame((_, delta) => {
    // Clamp: after the window was hidden, rAF resumes with a huge delta.
    const dt = Math.min(delta, 0.1);
    const moving = orbit.update(dt, {
      inertia: !reducedMotion,
      smoothing: reducedMotion ? 18 : 7,
      reducedMotion,
    });
    const p = orbit.cameraPosition();
    camera.position.set(p.x, p.y, p.z);
    camera.lookAt(0, 0, 0);
    if (moving) invalidate();
  });

  return null;
}
