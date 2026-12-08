import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { BufferAttribute, BufferGeometry, ShaderMaterial, Vector3 } from 'three';
import { CIRCUITS } from '../data/circuits';
import { latLonToVector3 } from '../geo/coords';
import { useCalendar } from '../state/calendarStore';
import { useSelectedCircuit } from '../state/selectedCircuitStore';
import { useSettings } from '../state/settingsStore';
import { horizonFacing, pickMarker, type ScreenMarker } from './markers';
import { markerFragment, markerVertex } from './shaders';

const HIT_RADIUS_PX = 14;
/** A press that moves less than this is a click, not a drag. */
const CLICK_SLOP_PX = 5;

/**
 * All circuit markers in one Points draw call. Far-side markers are hidden in
 * the vertex shader. Hover and selection are uniforms, so pointer movement
 * never re-renders React; only a click (selection change) does.
 * The featured round's circuit strobes: green while its weekend is under way,
 * kerb red while it is the next round. Past and later rounds look normal.
 */
export function CircuitMarkers() {
  const camera = useThree((s) => s.camera);
  const element = useThree((s) => s.gl.domElement);
  const invalidate = useThree((s) => s.invalidate);
  const dpr = useThree((s) => s.viewport.dpr);
  const selectedId = useSelectedCircuit((s) => s.selectedId);
  const focusCircuitId = useCalendar((s) => s.focus?.round.circuitId);
  const focusLive = useCalendar((s) => s.focus?.live ?? false);
  const droppedRounds = useCalendar((s) => s.season?.dropped);
  const pulse = useSettings((s) => s.animationEnabled && !s.reducedMotion);

  const points = useMemo(() => CIRCUITS.map((c) => latLonToVector3(c.lat, c.lon)), []);

  const geometry = useMemo(() => {
    const pos = new Float32Array(points.length * 3);
    const index = new Float32Array(points.length);
    const dropped = new Float32Array(points.length);
    points.forEach((p, i) => {
      pos.set([p.x, p.y, p.z], i * 3);
      index[i] = i;
      dropped[i] = droppedRounds?.some((d) => d.circuitId === CIRCUITS[i]!.id) ? 1 : 0;
    });
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('aIndex', new BufferAttribute(index, 1));
    g.setAttribute('aDropped', new BufferAttribute(dropped, 1));
    return g;
  }, [points, droppedRounds]);

  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: markerVertex,
        fragmentShader: markerFragment,
        uniforms: {
          uPixelRatio: { value: 1 },
          uSelected: { value: -1 },
          uHover: { value: -1 },
          uFocus: { value: -1 },
          uFocusLive: { value: 0 },
          uTime: { value: 0 },
          uPulse: { value: 0 },
        },
        transparent: true,
        depthTest: false,
        depthWrite: false,
      }),
    [],
  );

  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);

  useEffect(() => {
    material.uniforms.uPixelRatio!.value = dpr;
    invalidate();
  }, [dpr, material, invalidate]);

  useEffect(() => {
    material.uniforms.uSelected!.value = CIRCUITS.findIndex((c) => c.id === selectedId);
    invalidate();
  }, [selectedId, material, invalidate]);

  useEffect(() => {
    material.uniforms.uFocus!.value = CIRCUITS.findIndex((c) => c.id === focusCircuitId);
    material.uniforms.uFocusLive!.value = focusLive ? 1 : 0;
    material.uniforms.uPulse!.value = pulse ? 1 : 0;
    invalidate();
  }, [focusCircuitId, focusLive, pulse, material, invalidate]);

  // Strobe clock. Runs only in the continuous frame loop (ambient animation on), so it adds no frames.
  useFrame(({ clock }) => {
    if (pulse) material.uniforms.uTime!.value = clock.elapsedTime;
  });

  // Picking on the CPU: project the few markers and take the nearest one.
  useEffect(() => {
    const v = new Vector3();
    const project = (): ScreenMarker[] => {
      const w = element.clientWidth;
      const h = element.clientHeight;
      return points.map((p, index) => {
        v.set(p.x, p.y, p.z).project(camera);
        return {
          index,
          x: ((v.x + 1) / 2) * w,
          y: ((1 - v.y) / 2) * h,
          facing: horizonFacing(p, camera.position),
        };
      });
    };
    const pickAt = (e: PointerEvent) => {
      const r = element.getBoundingClientRect();
      return pickMarker(project(), e.clientX - r.left, e.clientY - r.top, HIT_RADIUS_PX);
    };

    let downX = 0;
    let downY = 0;
    let pressed = false;
    const setHover = (i: number) => {
      if (material.uniforms.uHover!.value === i) return;
      material.uniforms.uHover!.value = i;
      element.style.cursor = i >= 0 ? 'pointer' : '';
      invalidate();
    };

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      pressed = true;
      downX = e.clientX;
      downY = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      if (e.buttons === 0) setHover(pickAt(e));
      else if (pressed) setHover(-1);
    };
    const onUp = (e: PointerEvent) => {
      if (!pressed || e.button !== 0) return;
      pressed = false;
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > CLICK_SLOP_PX) return;
      const i = pickAt(e);
      // Clicking empty space clears the selection.
      useSelectedCircuit.getState().select(i >= 0 ? CIRCUITS[i]!.id : null);
      setHover(i);
    };
    const onLeave = () => setHover(-1);

    element.addEventListener('pointerdown', onDown);
    element.addEventListener('pointermove', onMove);
    element.addEventListener('pointerup', onUp);
    element.addEventListener('pointerleave', onLeave);
    return () => {
      element.removeEventListener('pointerdown', onDown);
      element.removeEventListener('pointermove', onMove);
      element.removeEventListener('pointerup', onUp);
      element.removeEventListener('pointerleave', onLeave);
      element.style.cursor = '';
    };
  }, [element, camera, points, material, invalidate]);

  return <points geometry={geometry} material={material} renderOrder={3} frustumCulled={false} dispose={null} />;
}
