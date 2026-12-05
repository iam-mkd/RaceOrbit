import { useEffect, useRef } from 'react';
import { useSettings } from '../state/settingsStore';
import { QUALITY_LEVELS } from '../globe/quality';
import { perfStats } from './perfStats';

const REFRESH_MS = 500;

/** Developer overlay. Text is written directly to the DOM twice a second. */
export function PerfOverlay() {
  const ref = useRef<HTMLPreElement>(null);
  const quality = useSettings((s) => s.quality);
  const setSetting = useSettings((s) => s.set);

  useEffect(() => {
    const id = window.setInterval(() => {
      const s = perfStats.summarize();
      if (!ref.current) return;
      ref.current.textContent =
        `${s.fps.toFixed(0).padStart(3)} fps   ${s.frameMs.toFixed(2)} ms\n` +
        `p99 ${s.p99FrameMs.toFixed(1)} ms   long ${s.longFrames}\n` +
        `render cpu ${s.renderCpuMs.toFixed(2)} ms\n` +
        `draws ${s.drawCalls}   tris ${(s.triangles / 1000).toFixed(1)}k\n` +
        `geo ${s.geometries}   tex ${s.textures}   prog ${s.programs}\n` +
        `${s.width}x${s.height} @${s.dpr.toFixed(2)}   ${s.frameloop}\n` +
        s.gpu.replace(/^ANGLE \((.*)\)$/, '$1').slice(0, 48);
    }, REFRESH_MS);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="pointer-events-auto absolute bottom-4 left-4 z-50 w-72 rounded-lg border border-line bg-surface/85 p-3 font-mono text-[11px] leading-[1.5] text-ink-muted shadow-panel">
      <div className="mb-1.5 flex items-center justify-between text-[10px] uppercase tracking-[0.14em] text-ink-faint">
        <span>Dev · Performance</span>
        <span>Ctrl+Shift+P</span>
      </div>
      <pre ref={ref} className="whitespace-pre text-ink">measuring…</pre>
      <div className="mt-2 flex gap-1" role="radiogroup" aria-label="Globe quality">
        {QUALITY_LEVELS.map((q) => (
          <button
            key={q}
            type="button"
            role="radio"
            aria-checked={quality === q}
            onClick={() => setSetting('quality', q)}
            className={`flex-1 rounded px-2 py-1 capitalize transition-colors ${
              quality === q ? 'bg-ink/15 text-ink' : 'text-ink-faint hover:bg-ink/5 hover:text-ink-muted'
            }`}
          >
            {q}
          </button>
        ))}
      </div>
    </div>
  );
}
