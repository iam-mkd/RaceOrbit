import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';

/**
 * The Floodlit signature: one light falling from above onto the chosen row, sliding to the next
 * choice (240 ms, ease-out) rather than switching. Put the returned ref on the positioned list or
 * table wrapper; mark the chosen row with data-lit. Under reduced motion the light jumps.
 */
export function useFloodlight<T extends HTMLElement>(key: unknown) {
  const ref = useRef<T>(null);
  const [style, setStyle] = useState<CSSProperties>({ opacity: 0 });
  useLayoutEffect(() => {
    const host = ref.current;
    const row = host?.querySelector<HTMLElement>('[data-lit]');
    if (!host || !row) return setStyle({ opacity: 0 });
    const h = host.getBoundingClientRect();
    const r = row.getBoundingClientRect();
    setStyle({ transform: `translateY(${r.top - h.top + host.scrollTop}px)`, height: r.height, opacity: 1 });
  }, [key]);
  return { ref, lamp: <span aria-hidden className="flood flood-edge pointer-events-none absolute inset-x-0 top-0 rounded-md transition-[transform,height,opacity] duration-[240ms] ease-out-strong" style={style} /> };
}
