import { useCallback, useEffect, useMemo, useState } from 'react';
import { GlobeCanvas } from '../globe/GlobeCanvas';
import { PerfOverlay } from '../dev/PerfOverlay';
import { CircuitCard } from './CircuitCard';
import { CountdownPill } from './CountdownPill';
import { NewsPanel } from './NewsPanel';
import { ResultsPanel } from './ResultsPanel';
import { StandingsPanel } from './StandingsPanel';
import { SettingsPanel } from './SettingsPanel';
import { F1_SEASONS } from '../data/calendars';
import { featuredLocationFor, holdFeatured } from '../state/featuredSession';
import { startCalendarClock, useCalendar } from '../state/calendarStore';
import { startF1DataRefresh } from '../state/f1DataStore';
import { startNewsRefresh } from '../state/newsStore';
import { useSettings } from '../state/settingsStore';
import { useSuite } from '../state/suiteStore';
import { RaceExplorer } from '../explorer/RaceExplorer';
import { WallpaperControl } from './WallpaperControl';

export function App() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const showPerf = useSettings((s) => s.showPerfOverlay);
  const setSetting = useSettings((s) => s.set);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const closeSettings = useCallback(() => setSettingsOpen(false), []);

  // The current/next round's circuit is featured (the globe rests there) whether
  // or not the countdown widget is shown. Store changes only on weekend boundaries.
  // After the last round nothing is featured: the globe rests on the user's country.
  const round = useCalendar((s) => s.focus?.round);
  const featured = useMemo(() => (round ? featuredLocationFor(round) : null), [round]);
  useEffect(() => (ready && featured ? holdFeatured(featured) : undefined), [ready, featured]);

  const onReady = useCallback(() => setReady(true), []);
  const onError = useCallback((m: string) => setError(m), []);

  // Standings follow the season whose results are shown; it changes after the next season's opener.
  const dataSeason = useCalendar((s) => s.rounds[0]?.season);

  useEffect(() => startCalendarClock(F1_SEASONS), []);
  useEffect(() => (dataSeason ? startF1DataRefresh(dataSeason) : undefined), [dataSeason]);
  useEffect(() => startNewsRefresh(), []);

  // Ctrl+Shift+P toggles the developer performance overlay; Ctrl+, the settings panel.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.code === 'KeyP') {
        e.preventDefault();
        setSetting('showPerfOverlay', !useSettings.getState().showPerfOverlay);
      } else if (e.ctrlKey && !e.shiftKey && e.code === 'Comma') {
        e.preventDefault();
        setSettingsOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setSetting]);

  const page = useSuite((s) => s.page);
  const setPage = useSuite((s) => s.setPage);

  return (
    <div className="flex h-full w-full bg-void">
      <aside className="flex w-[188px] shrink-0 flex-col gap-7 border-r border-line bg-surface px-3 py-5">
        <span className="px-2 font-display text-[19px] font-semibold tracking-[-0.03em] text-ink">
          Race<span className="text-accent">Orbit</span>
        </span>
        <nav aria-label="Main navigation" className="grid gap-1">
          {(
            [
              ['home', 'Home'],
              ['race', 'Race Explorer'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-current={page === id ? 'page' : undefined}
              onClick={() => setPage(id)}
              className="rounded-lg border border-transparent px-2.5 py-2 text-left text-[13.5px] text-ink-muted hover:bg-surface-raised aria-[current=page]:border-[#39304c] aria-[current=page]:bg-[#252032] aria-[current=page]:text-[#e6ddff]"
            >
              {label}
            </button>
          ))}
        </nav>
        <div className="mt-auto grid gap-2 px-2">
          <button
            type="button"
            onClick={() => setSettingsOpen((o) => !o)}
            aria-expanded={settingsOpen}
            title="Settings (Ctrl+,)"
            className="-mx-2 rounded-lg px-2 py-1.5 text-left text-[12.5px] text-ink-muted hover:bg-surface-raised hover:text-ink"
          >
            ⚙ Settings
          </button>
          <span className="text-[11px] uppercase tracking-[0.16em] text-ink-faint">Prototype</span>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex min-h-[56px] items-center justify-between gap-3 border-b border-line px-6">
          <Breadcrumb />
          <WallpaperControl />
        </div>

        <div className="relative min-h-0 flex-1">
          <main className="absolute inset-0" hidden={page !== 'home'}>
            <div
              className={`absolute inset-0 transition-opacity duration-[1200ms] ease-out-quint ${ready ? 'opacity-100' : 'opacity-0'}`}
            >
              <GlobeCanvas onReady={onReady} onError={onError} paused={page !== 'home'} />
            </div>

            {error && (
              <div role="alert" className="absolute inset-x-0 top-1/2 mx-auto w-fit -translate-y-1/2 rounded-panel border border-line bg-surface px-5 py-4 text-sm text-ink-muted shadow-panel">
                Earth imagery could not be loaded ({error}). Run <code className="font-mono text-ink">npm run assets</code> and restart.
              </div>
            )}

            {ready && (
              <>
                <CountdownPill />
                <NewsPanel />
                <StandingsPanel />
                <ResultsPanel />
                <CircuitCard />
              </>
            )}
          </main>

          {page === 'race' && <RaceExplorer />}

          {settingsOpen && <SettingsPanel onClose={closeSettings} />}

          {showPerf && page === 'home' && <PerfOverlay />}
        </div>
      </div>
    </div>
  );
}

function Breadcrumb() {
  const page = useSuite((s) => s.page);
  return <span className="text-[13px] text-ink-muted">{page === 'home' ? 'Home' : 'Race Explorer'}</span>;
}
