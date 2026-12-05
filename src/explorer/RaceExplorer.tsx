import { useEffect, useRef, useState, type ReactNode } from 'react';
import { F1_SEASONS } from '../data/calendars';
import { findCircuit } from '../data/circuits';
import { availableRaces, loadRace } from '../data/races';
import type { RaceFixture } from '../domain/race';
import { useSuite, type RaceView } from '../state/suiteStore';
import { Overview } from './Overview';
import { Pace } from './Pace';
import { Strategy } from './Strategy';

const VIEWS: { id: RaceView; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'pace', label: 'Pace' },
  { id: 'strategy', label: 'Strategy' },
];

export function Card({ title, meta, className = '', children }: { title?: string; meta?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={`min-w-0 rounded-xl border border-line bg-surface p-5 ${className}`}>
      {title && (
        <header className="mb-3.5 flex items-center justify-between gap-3">
          <h2 className="text-[16px] font-semibold tracking-[-0.02em]">{title}</h2>
          {meta && <span className="text-[12px] text-ink-muted">{meta}</span>}
        </header>
      )}
      {children}
    </section>
  );
}

export const LABEL = 'text-[11px] font-semibold uppercase tracking-[0.13em] text-ink-muted';

/** Completed-race workspace: Overview, Pace and Strategy for one race session. */
export function RaceExplorer() {
  const picked = useSuite((s) => s.race);
  const view = useSuite((s) => s.view);
  const setView = useSuite((s) => s.setView);
  const key = picked ?? availableRaces()[0] ?? null;
  const [loaded, setLoaded] = useState<{ key: string; race: RaceFixture | null; error?: string } | null>(null);
  const keyId = key ? `${key.season}-${key.round}` : '';
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!key) return;
    let live = true;
    loadRace(key.season, key.round).then(
      (race) => live && setLoaded({ key: keyId, race }),
      (e: unknown) => live && setLoaded({ key: keyId, race: null, error: String(e) }),
    );
    return () => {
      live = false;
    };
    // keyId identifies the race; the key object is rebuilt each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keyId]);

  // Opening a race moves focus to its title for keyboard and screen-reader users.
  useEffect(() => title.current?.focus(), [keyId, loaded]);

  const calendarRound = key && F1_SEASONS.find((s) => s.season === key.season)?.rounds.find((r) => r.round === key.round);
  const circuit = calendarRound ? findCircuit(calendarRound.circuitId) : undefined;
  const race = loaded?.key === keyId ? loaded.race : null;

  return (
    <div className="absolute inset-0 overflow-y-auto">
      <div className="mx-auto max-w-[1330px] px-10 pb-12 pt-7 max-[900px]:px-5">
        {!key ? (
          <p className="text-ink-muted">No race data is available yet.</p>
        ) : (
          <>
            <header className="mb-5 mt-2 flex items-end justify-between gap-3">
              <div>
                <p className={LABEL}>
                  {key.season} season · Round {key.round}
                </p>
                <h1 ref={title} tabIndex={-1} className="my-1.5 font-display text-[clamp(1.9rem,3.4vw,3.2rem)] font-semibold leading-[1.05] tracking-[-0.05em] outline-none">
                  {calendarRound?.name ?? `Round ${key.round}`}
                </h1>
                <p className="text-ink-muted">{circuit?.name ?? ''} · Race session</p>
              </div>
              {race && (
                <span className="text-right text-[12px] text-ink-faint">
                  Data: OpenF1 · fetched {new Date(race.fetchedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
                </span>
              )}
            </header>

            <nav aria-label="Race views" className="mb-5 flex gap-1 border-b border-line">
              {VIEWS.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  aria-pressed={view === v.id}
                  onClick={() => setView(v.id)}
                  className="rounded-t-lg border-b-2 border-transparent px-4 pb-2.5 pt-2 text-[13.5px] text-ink-muted hover:bg-surface-raised aria-pressed:border-select aria-pressed:bg-surface-raised aria-pressed:text-ink"
                >
                  {v.label}
                </button>
              ))}
            </nav>

            {!race ? (
              <p className="text-ink-muted">{loaded?.error ? `Race data could not be read (${loaded.error}).` : 'Loading race data…'}</p>
            ) : view === 'overview' ? (
              <Overview key={keyId} race={race} />
            ) : view === 'pace' ? (
              <Pace key={keyId} race={race} />
            ) : (
              <Strategy key={keyId} race={race} />
            )}
          </>
        )}
      </div>
    </div>
  );
}
