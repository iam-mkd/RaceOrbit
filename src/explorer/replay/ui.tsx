import { useEffect, useState, type ReactNode } from 'react';
import { useReplayClock } from '../../state/replayStore';

/** A dashboard panel: title bar over a dark surface. */
export function Panel({ title, meta, className = '', children }: { title: string; meta?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={`min-w-0 rounded-lg border border-line bg-surface ${className}`}>
      <header className="flex items-center justify-between gap-2 border-b border-line bg-surface-raised px-3 py-1.5">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-muted">{title}</h2>
        {meta && <span className="text-[11px] uppercase tracking-[0.1em] text-ink-faint">{meta}</span>}
      </header>
      <div className="p-3">{children}</div>
    </section>
  );
}

/** Replay time, updated at most every `ms` while playing (at once when paused or scrubbing). */
export function useReplayTime(ms = 250): number {
  const [time, setTime] = useState(() => useReplayClock.getState().time);
  useEffect(() => {
    let last = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = useReplayClock.subscribe((s) => {
      const now = performance.now();
      clearTimeout(timer);
      if (!s.playing || now - last >= ms) {
        last = now;
        setTime(s.time);
      } else {
        timer = setTimeout(() => {
          last = performance.now();
          setTime(useReplayClock.getState().time);
        }, ms);
      }
    });
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [ms]);
  return time;
}
