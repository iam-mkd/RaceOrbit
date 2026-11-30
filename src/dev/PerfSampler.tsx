import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { perfStats } from './perfStats';

function detectGpu(gl: WebGL2RenderingContext | WebGLRenderingContext): string {
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : 'unavailable';
}

/**
 * Takes over rendering (priority 1) so it can time the render call, and
 * records the real interval between frames from rAF timestamps. The frame-loop
 * label is written every frame from R3F's own state, so it cannot go stale
 * (it used to stay 'never' after a restore).
 */
export function PerfSampler({ half }: { half: boolean }) {
  const gl = useThree((s) => s.gl);
  const frameloop = useThree((s) => s.frameloop);

  useEffect(() => {
    perfStats.snapshot.gpu = detectGpu(gl.getContext());
    perfStats.reset();
  }, [gl]);

  // Restart the statistics whenever the render mode changes.
  useEffect(() => perfStats.reset(), [frameloop, half]);

  const last = useRef(0);
  useFrame(({ gl: renderer, scene, camera, size, viewport, frameloop: loop }) => {
    const now = performance.now();
    renderer.render(scene, camera);
    const renderMs = performance.now() - now;
    if (last.current > 0) perfStats.record(now - last.current, renderMs);
    last.current = now;

    const s = perfStats.snapshot;
    s.drawCalls = renderer.info.render.calls;
    s.triangles = renderer.info.render.triangles;
    s.geometries = renderer.info.memory.geometries;
    s.textures = renderer.info.memory.textures;
    s.programs = renderer.info.programs?.length ?? 0;
    s.dpr = viewport.dpr;
    s.width = size.width;
    s.height = size.height;
    s.frameloop = half && loop === 'demand' ? 'demand ½' : loop;
  }, 1);

  return null;
}
