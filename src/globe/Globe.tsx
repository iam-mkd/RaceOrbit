import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  BackSide,
  CustomBlending,
  OneFactor,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from 'three';
import { latLonToVector3 } from '../geo/coords';
import { subsolarPoint } from '../geo/sun';
import { useSettings } from '../state/settingsStore';
import { QUALITY_PRESETS } from './quality';
import {
  atmosphereFragment,
  atmosphereVertex,
  cloudFragment,
  cloudVertex,
  earthFragment,
  earthVertex,
} from './shaders';
import { useEarthTextures } from './useEarthTextures';

const CLOUD_RADIUS = 1.008;
const ATMOSPHERE_RADIUS = 1.06;
const CLOUD_DRIFT = 0.0004; // texture widths per second (~42 min per lap)
const SUN_UPDATE_MS = 60_000;

interface GlobeProps {
  onReady?: () => void;
  onError?: (message: string) => void;
}

export function Globe({ onReady, onError }: GlobeProps) {
  const quality = useSettings((s) => s.quality);
  const showClouds = useSettings((s) => s.showClouds);
  const animationEnabled = useSettings((s) => s.animationEnabled);
  const preset = QUALITY_PRESETS[quality];
  const invalidate = useThree((s) => s.invalidate);

  const { textures, error } = useEarthTextures(preset.textureTier, preset.anisotropy);

  // Shared, mutable uniforms: updated in place, never re-created.
  const shared = useMemo(
    () => ({
      uSunDir: { value: new Vector3(1, 0, 0) },
      uCloudOffset: { value: 0 },
    }),
    [],
  );

  const geometries = useMemo(() => {
    const s = preset.segments;
    return {
      earth: new SphereGeometry(1, s, s / 2),
      clouds: new SphereGeometry(CLOUD_RADIUS, s, s / 2),
      atmosphere: new SphereGeometry(ATMOSPHERE_RADIUS, s / 2, s / 4),
    };
  }, [preset.segments]);
  useEffect(
    () => () => {
      geometries.earth.dispose();
      geometries.clouds.dispose();
      geometries.atmosphere.dispose();
    },
    [geometries],
  );

  const materials = useMemo(() => {
    const earth = new ShaderMaterial({
      vertexShader: earthVertex,
      fragmentShader: earthFragment,
      uniforms: {
        ...shared,
        uDay: { value: null },
        uNight: { value: null },
        uClouds: { value: null },
        uCloudShadow: { value: 1 },
      },
    });
    const clouds = new ShaderMaterial({
      vertexShader: cloudVertex,
      fragmentShader: cloudFragment,
      uniforms: { ...shared, uClouds: { value: null } },
      transparent: true,
      depthWrite: false,
    });
    const atmosphere = new ShaderMaterial({
      vertexShader: atmosphereVertex,
      fragmentShader: atmosphereFragment,
      uniforms: {
        uSunDir: shared.uSunDir,
        uLimb: { value: Math.sqrt(1 - 1 / (ATMOSPHERE_RADIUS * ATMOSPHERE_RADIUS)) },
      },
      side: BackSide,
      // Additive light, with alpha added too: on the transparent Home canvas the shell must not
      // turn opaque and hide the sky behind it. Over space this matches plain additive blending.
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneFactor,
      blendSrcAlpha: OneFactor,
      blendDstAlpha: OneFactor,
      transparent: true,
      depthWrite: false,
    });
    return { earth, clouds, atmosphere };
  }, [shared]);
  useEffect(
    () => () => {
      materials.earth.dispose();
      materials.clouds.dispose();
      materials.atmosphere.dispose();
    },
    [materials],
  );

  // Bind textures when a set finishes loading.
  useEffect(() => {
    if (!textures) return;
    const eu = materials.earth.uniforms;
    eu.uDay!.value = textures.day;
    eu.uNight!.value = textures.night;
    eu.uClouds!.value = textures.clouds;
    materials.clouds.uniforms.uClouds!.value = textures.clouds;
    invalidate();
    onReady?.();
  }, [textures, materials, invalidate, onReady]);

  useEffect(() => {
    if (error) onError?.(error);
  }, [error, onError]);

  useEffect(() => {
    materials.earth.uniforms.uCloudShadow!.value = showClouds ? 1 : 0;
    invalidate();
  }, [showClouds, materials, invalidate]);

  // Real sun position from the current UTC time; refreshed once a minute.
  useEffect(() => {
    const update = () => {
      const p = subsolarPoint(new Date());
      const v = latLonToVector3(p.lat, p.lon);
      shared.uSunDir.value.set(v.x, v.y, v.z);
      invalidate();
    };
    update();
    const id = window.setInterval(update, SUN_UPDATE_MS);
    return () => window.clearInterval(id);
  }, [shared, invalidate]);

  useFrame((_, delta) => {
    if (!animationEnabled || !showClouds) return;
    // Clamp so a long pause (hidden window) doesn't jump the clouds.
    const dt = Math.min(delta, 0.1);
    shared.uCloudOffset.value = (shared.uCloudOffset.value + CLOUD_DRIFT * dt) % 1;
  });

  if (!textures) return null;

  return (
    <group>
      <mesh geometry={geometries.earth} material={materials.earth} dispose={null} />
      {showClouds && (
        <mesh geometry={geometries.clouds} material={materials.clouds} renderOrder={1} dispose={null} />
      )}
      <mesh geometry={geometries.atmosphere} material={materials.atmosphere} renderOrder={2} dispose={null} />
    </group>
  );
}
