import { useEffect, useRef, useState, type ReactNode } from 'react';
import { F1_SEASONS } from '../data/calendars';
import { findCircuit } from '../data/circuits';
import { availableRaces, hasRaceData, loadRace } from '../data/races';
import type { RaceFixture } from '../domain/race';
import { newerRace, raceKey, useRaceCache, type RaceStatus } from '../state/raceStore';
import { useSuite, type RaceView } from '../state/suiteStore';
import { Overview } from './Overview';
import { Pace } from './Pace';
import { Replay } from './replay/Replay';
import { Strategy } from './Strategy';

const VIEWS: { id: RaceView; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'pace', label: 'Pace' },
  { id: 'strategy', label: 'Strategy' },
  { id: 'replay', label: 'Replay' },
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
  const downloadedKeys = useRaceCache((s) => Object.keys(s.races).join());
  const key = picked ?? newestRace(downloadedKeys);
  const keyId = key ? raceKey(key.season, key.round) : '';
  const downloaded = useRaceCache((s) => s.races[keyId]);
  const status = useRaceCache((s) => s.status[keyId]);
  const error = useRaceCache((s) => s.errors[keyId]);
  const download = useRaceCache((s) => s.download);
  // The copy bundled with the app, if any (null once known to be absent or unreadable).
  const [bundled, setBundled] = useState<{ key: string; race: RaceFixture | null; error?: string } | null>(null);
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!key || !hasRaceData(key.season, key.round)) return;
    let live = true;
    loadRace(key.season, key.round).then(
      (race) => live && setBundled({ key: keyId, race }),
      (e: unknown) => live && setBundled({ key: keyId, race: null, error: String(e) }),
    );
    return () => {
      live = false;
    };
    // keyId identifies the race; the key object is rebuilt each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keyId]);

  const isBundled = key ? hasRaceData(key.season, key.round) : false;
  const bundledKnown = !isBundled || bundled?.key === keyId;
  const race = newerRace(downloaded, isBundled && bundled?.key === keyId ? bundled.race : null);

  // Nothing on this computer yet: download it once (a failure waits for "Try again").
  useEffect(() => {
    if (key && bundledKnown && !race && status === undefined) void download(key.season, key.round);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keyId, bundledKnown, race, status]);

  // Opening a race moves focus to its title for keyboard and screen-reader users.
  const hasRace = race !== null;
  useEffect(() => title.current?.focus(), [keyId, hasRace]);

  const calendarRound = key && F1_SEASONS.find((s) => s.season === key.season)?.rounds.find((r) => r.round === key.round);
  const circuit = calendarRound ? findCircuit(calendarRound.circuitId) : undefined;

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
              {race && key && (
                <div className="grid justify-items-end gap-1 text-right text-[12px] text-ink-faint">
                  <span>
                    Data: OpenF1 · fetched {new Date(race.fetchedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })} · saved for offline use
                  </span>
                  <button
                    type="button"
                    disabled={status === 'loading'}
                    onClick={() => void download(key.season, key.round)}
                    className="rounded-md border border-line px-2.5 py-1 text-ink-muted hover:bg-surface-raised disabled:opacity-60"
                  >
                    {status === 'loading' ? 'Refreshing…' : 'Refresh from OpenF1'}
                  </button>
                  {status && status !== 'loading' && <span role="status">Refresh failed: {failure(status, error)} Showing the saved copy.</span>}
                </div>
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
              <div role="status" className="grid justify-items-start gap-3 text-ink-muted">
                <p>
                  {!bundledKnown || status === 'loading' || status === undefined
                    ? 'Downloading race data from OpenF1…'
                    : failure(status, error ?? (bundled?.key === keyId ? bundled.error : undefined))}
                </p>
                {bundledKnown && status && status !== 'loading' && (
                  <button type="button" onClick={() => void download(key.season, key.round)} className="rounded-lg bg-accent px-3 py-1.5 text-[13px] font-semibold text-void hover:brightness-110">
                    Try again
                  </button>
                )}
              </div>
            ) : view === 'overview' ? (
              <Overview key={keyId} race={race} />
            ) : view === 'pace' ? (
              <Pace key={keyId} race={race} />
            ) : view === 'strategy' ? (
              <Strategy key={keyId} race={race} />
            ) : (
              <Replay key={keyId} race={race} />
            )}
          </>
        )}
      </div>
    </div>
  );
}

/** Newest race bundled or downloaded; `downloaded` is the cache's keys, comma-joined. */
function newestRace(downloaded: string): { season: number; round: number } | null {
  const all = [
    ...availableRaces(),
    ...downloaded
      .split(',')
      .filter(Boolean)
      .map((k) => ({ season: Number(k.split('-')[0]), round: Number(k.split('-')[1]) })),
  ];
  return all.sort((a, b) => b.season - a.season || b.round - a.round)[0] ?? null;
}

function failure(status: Exclude<RaceStatus, 'loading'>, error: string | undefined): string {
  if (status === 'failed') return `Race data could not be downloaded. Check the connection and try again.${error ? ` (${error})` : ''}`;
  return error ?? 'Race data is not available yet.';
}
