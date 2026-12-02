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

  return (
    <main className="relative h-full w-full bg-void">
      <div
        className={`absolute inset-0 transition-opacity duration-[1200ms] ease-out-quint ${ready ? 'opacity-100' : 'opacity-0'}`}
      >
        <GlobeCanvas onReady={onReady} onError={onError} />
      </div>

      <header className="pointer-events-none absolute left-7 top-6 flex items-baseline gap-3">
        <button
          type="button"
          onClick={() => setSettingsOpen((o) => !o)}
          aria-label="Settings"
          aria-expanded={settingsOpen}
          title="Settings (Ctrl+,)"
          className="pointer-events-auto -ml-1.5 self-center rounded-md px-1.5 py-0.5 text-[15px] leading-none text-ink-faint hover:bg-surface-raised hover:text-ink"
        >
          ⚙
        </button>
        <span className="font-display text-[15px] font-semibold tracking-[0.02em] text-ink">
          Race<span className="text-accent">Orbit</span>
        </span>
        <span className="text-[11px] uppercase tracking-[0.16em] text-ink-faint">Prototype</span>
      </header>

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

      {settingsOpen && <SettingsPanel onClose={closeSettings} />}

      {showPerf && <PerfOverlay />}
    </main>
  );
}
