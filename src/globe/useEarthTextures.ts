import { useEffect, useState } from 'react';
import { RepeatWrapping, SRGBColorSpace, TextureLoader, type Texture } from 'three';

export interface EarthTextures {
  day: Texture;
  night: Texture;
  clouds: Texture;
}

function disposeAll(set: EarthTextures | null) {
  if (!set) return;
  set.day.dispose();
  set.night.dispose();
  set.clouds.dispose();
}

/**
 * Loads the texture set for a quality tier. On tier change the previous set
 * stays bound until the new one is ready (no flash), then is disposed so GPU
 * memory is released. Load failures surface as `error` instead of a blank globe.
 */
export function useEarthTextures(tier: 'low' | 'high', anisotropy: number) {
  const [textures, setTextures] = useState<EarthTextures | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loader = new TextureLoader();
    const base = `${import.meta.env.BASE_URL}textures/${tier}`;
    Promise.all([
      loader.loadAsync(`${base}/day.jpg`),
      loader.loadAsync(`${base}/night.jpg`),
      loader.loadAsync(`${base}/clouds.jpg`),
    ]).then(
      ([day, night, clouds]) => {
        const set: EarthTextures = { day, night, clouds };
        day.colorSpace = SRGBColorSpace;
        night.colorSpace = SRGBColorSpace;
        // Clouds are a linear coverage mask; wrap horizontally for drift.
        clouds.wrapS = RepeatWrapping;
        for (const t of [day, night, clouds]) t.anisotropy = anisotropy;
        if (cancelled) disposeAll(set);
        else {
          setTextures(set);
          setError(null);
        }
      },
      (e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : `Failed to load ${tier} textures`);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [tier, anisotropy]);

  // Dispose each set once it has been replaced or the globe unmounts.
  useEffect(() => () => disposeAll(textures), [textures]);

  return { textures, error };
}
