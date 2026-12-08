import { Canvas } from '@react-three/fiber';
import { ACESFilmicToneMapping } from 'three';
import { useSettings } from '../state/settingsStore';
import { PerfSampler } from '../dev/PerfSampler';
import { CameraRig } from './CameraRig';
import { CircuitMarkers } from './CircuitMarkers';
import { Globe } from './Globe';
import { HalfRefreshDriver } from './HalfRefreshDriver';
import { Starfield } from './Starfield';
import { QUALITY_PRESETS } from './quality';
import { useAppVisible } from '../platform/windowVisibility';

interface GlobeCanvasProps {
  onReady: () => void;
  onError: (message: string) => void;
  /** Stop rendering while another suite page covers the globe. */
  paused?: boolean;
  /** 'space': black with stars (the wallpaper). 'clear': transparent, the page's own ground shows through. */
  ground?: 'space' | 'clear';
}

/**
 * Render policy:
 *  - window hidden/minimised  -> 'never' (no GPU work at all)
 *  - ambient animation off    -> 'demand' (frames only during input/transitions)
 *  - half frame rate on        -> 'demand' + HalfRefreshDriver (every 2nd refresh)
 *  - otherwise                -> 'always' at display refresh, delta-time driven
 */
export function GlobeCanvas({ onReady, onError, paused = false, ground = 'space' }: GlobeCanvasProps) {
  const space = ground === 'space';
  const quality = useSettings((s) => s.quality);
  const animationEnabled = useSettings((s) => s.animationEnabled);
  const halfRefresh = useSettings((s) => s.halfRefresh);
  const showPerf = useSettings((s) => s.showPerfOverlay);
  const appVisible = useAppVisible();
  const visible = appVisible && !paused;
  const preset = QUALITY_PRESETS[quality];
  const half = visible && animationEnabled && halfRefresh;
  const frameloop = !visible ? 'never' : animationEnabled && !half ? 'always' : 'demand';

  return (
    <Canvas
      // MSAA is a context attribute: switching it needs a fresh WebGL context.
      key={`${preset.antialias ? 'msaa' : 'no-msaa'}-${ground}`}
      className="!absolute inset-0 touch-none"
      dpr={[1, preset.maxDpr]}
      frameloop={frameloop}
      gl={{ antialias: preset.antialias, alpha: !space, powerPreference: 'default', stencil: false }}
      camera={{ fov: 40, near: 0.05, far: 200, position: [0, 0, 3.4] }}
      onCreated={({ gl }) => {
        gl.setClearColor('#05070a', space ? 1 : 0);
        gl.toneMapping = ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.3;
      }}
    >
      {space && <Starfield count={preset.starCount} />}
      <Globe onReady={onReady} onError={onError} />
      <CircuitMarkers />
      <CameraRig />
      {half && <HalfRefreshDriver />}
      {showPerf && <PerfSampler half={half} />}
    </Canvas>
  );
}
