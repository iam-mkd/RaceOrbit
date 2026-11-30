import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';

/**
 * Half-refresh ambient loop for `frameloop="demand"`: requests a frame on every
 * 2nd display refresh, so idle cloud drift runs at half the refresh rate
 * (72 fps on 144 Hz) without judder. Input and camera glides still call
 * invalidate() themselves and render at full rate.
 */
export function HalfRefreshDriver() {
  const invalidate = useThree((s) => s.invalidate);

  useEffect(() => {
    let odd = false;
    let id = requestAnimationFrame(function tick() {
      odd = !odd;
      if (odd) invalidate();
      id = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(id);
  }, [invalidate]);

  return null;
}
