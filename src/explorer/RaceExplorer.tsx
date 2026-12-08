import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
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
    <section className={`min-w-0 rounded-panel border border-line bg-surface p-[18px] shadow-panel ${className}`}>
      {title && (
        <header className="mb-3.5 flex items-center justify-between gap-3">
          <h2 className="text-[15px] font-semibold">{title}</h2>
          {meta && <span className="text-[12px] text-ink-muted">{meta}</span>}
        </header>
      )}
      {children}
    </section>
  );
}

export const LABEL = 'text-[12px] font-semibold text-ink-muted';

/** Completed-race workspace: Overview, Pace and Strategy for one race session. */
export function RaceExplorer() {
  const picked = useSuite((s) => s.race);
  const view = useSuite((s) => s.view);
  const setView = useSuite((s) => s.setView);
  const pickRace = useSuite((s) => s.pickRace);
  const downloadedKeys = useRaceCache((s) => Object.keys(s.races).join());
  const races = allRaces(downloadedKeys);
  const key = picked ?? races[0] ?? null;
  const keyId = key ? raceKey(key.season, key.round) : '';
  const downloaded = useRaceCache((s) => s.races[keyId]);
  const status = useRaceCache((s) => s.status[keyId]);
  const error = useRaceCache((s) => s.errors[keyId]);
  const download = useRaceCache((s) => s.download);
  // The copy bundled with the app, if any (null once known to be absent or unreadable).
  const [bundled, setBundled] = useState<{ key: string; race: RaceFixture | null; error?: string } | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const picker = useRef<HTMLSelectElement>(null);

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

  // Opening a race moves focus to its title for keyboard and screen-reader users,
  // unless the race was chosen in the picker, which keeps focus for the next pick.
  const hasRace = race !== null;
  useEffect(() => {
    if (document.activeElement !== picker.current) title.current?.focus();
  }, [keyId, hasRace]);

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
                <RacePicker races={races} current={key} selectRef={picker} onPick={pickRace} />
                <h1 ref={title} tabIndex={-1} className="my-1 font-display text-[30px] font-semibold leading-tight outline-none">
                  {calendarRound?.name ?? `Round ${key.round}`}
                </h1>
                <p className="text-ink-muted">
                  {key.season} · Round {key.round} · {circuit?.name ?? ''} · Race session
                </p>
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

            <nav aria-label="Race views" className="mb-5 flex gap-0.5 border-b border-line">
              {VIEWS.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  aria-pressed={view === v.id}
                  onClick={() => setView(v.id)}
                  className="relative px-3.5 pb-3 pt-2 text-[14px] font-semibold text-ink-muted transition-colors duration-150 ease-out-strong hover:text-ink aria-pressed:text-ink"
                >
                  {v.label}
                  {view === v.id && <span className="kerb-x absolute inset-x-2.5 -bottom-px h-1" aria-hidden />}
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
                  <button type="button" onClick={() => void download(key.season, key.round)} className="rounded-md bg-ink px-3 py-1.5 text-[13px] font-semibold text-void transition-[background-color,transform] duration-150 ease-out-strong hover:bg-white active:scale-[0.97]">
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

type RaceRef = { season: number; round: number };

/** Every race bundled or downloaded, newest first, once each; `downloaded` is the cache's keys, comma-joined. */
function allRaces(downloaded: string): RaceRef[] {
  const all = [
    ...availableRaces(),
    ...downloaded
      .split(',')
      .filter(Boolean)
      .map((k) => ({ season: Number(k.split('-')[0]), round: Number(k.split('-')[1]) })),
  ];
  const seen = new Set<string>();
  return all
    .filter((r) => !seen.has(raceKey(r.season, r.round)) && seen.add(raceKey(r.season, r.round)))
    .sort((a, b) => b.season - a.season || b.round - a.round);
}

/** Choose which race Race Explorer shows, grouped by season. */
function RacePicker({
  races,
  current,
  selectRef,
  onPick,
}: {
  races: RaceRef[];
  current: RaceRef;
  selectRef: RefObject<HTMLSelectElement | null>;
  onPick: (season: number, round: number) => void;
}) {
  const value = raceKey(current.season, current.round);
  const seasons = [...new Set(races.map((r) => r.season))];
  // The open race may have no data here yet (downloading or failed): show it, but not as a choice.
  const listed = races.some((r) => raceKey(r.season, r.round) === value);
  return (
    <label className="mb-3 flex items-center gap-2 text-[13px] text-ink-muted">
      Race
      <select
        ref={selectRef}
        value={value}
        onChange={(e) => {
          const r = races.find((x) => raceKey(x.season, x.round) === e.target.value);
          if (r) onPick(r.season, r.round);
        }}
        className="min-w-[260px] rounded-md border border-line-strong bg-surface px-2.5 py-1.5 text-[13px] text-ink"
      >
        {!listed && (
          <option value={value} disabled>
            R{current.round} · {raceName(current)}
          </option>
        )}
        {seasons.map((season) => (
          <optgroup key={season} label={`${season} season`}>
            {races
              .filter((r) => r.season === season)
              .map((r) => (
                <option key={r.round} value={raceKey(r.season, r.round)}>
                  R{r.round} · {raceName(r)}
                </option>
              ))}
          </optgroup>
        ))}
      </select>
    </label>
  );
}

function raceName({ season, round }: RaceRef): string {
  return F1_SEASONS.find((s) => s.season === season)?.rounds.find((r) => r.round === round)?.name ?? `Round ${round}`;
}

function failure(status: Exclude<RaceStatus, 'loading'>, error: string | undefined): string {
  if (status === 'failed') return `Race data could not be downloaded. Check the connection and try again.${error ? ` (${error})` : ''}`;
  return error ?? 'Race data is not available yet.';
}
