import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { CirclePlay, Flag, Globe, Settings } from 'lucide-react';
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
  const view = useSuite((s) => s.view);
  const setPage = useSuite((s) => s.setPage);
  const setView = useSuite((s) => s.setView);
  const onReplay = page === 'race' && view === 'replay';

  return (
    <div className="flex h-full w-full bg-void">
      <aside className="flex w-[84px] shrink-0 flex-col gap-1 border-r border-line bg-rail px-2 py-3.5">
        <span className="mb-3.5 grid h-11 place-items-center" aria-label="RaceOrbit">
          <span className="text-center">
            <span className="block text-[15px] font-bold tracking-[0.02em] [font-stretch:75%]">RaceOrbit</span>
            <span className="kerb-x mx-auto mt-1 block h-1 w-7" aria-hidden />
          </span>
        </span>
        <nav aria-label="Main navigation" className="contents">
          <RailItem icon={<Globe />} label="Home" current={page === 'home'} onClick={() => setPage('home')} />
          <RailItem
            icon={<Flag />}
            label="Races"
            current={page === 'race' && !onReplay}
            onClick={() => {
              // Races never opens on Replay, even when Replay was the last view seen.
              if (view === 'replay') setView('overview');
              setPage('race');
            }}
          />
          <RailItem
            icon={<CirclePlay />}
            label="Replay"
            current={onReplay}
            onClick={() => {
              setView('replay');
              setPage('race');
            }}
          />
        </nav>
        <span className="flex-1" />
        <RailItem icon={<Settings />} label="Settings" current={false} expanded={settingsOpen} title="Settings (Ctrl+,)" onClick={() => setSettingsOpen((o) => !o)} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex min-h-[56px] items-center justify-between gap-3 border-b border-line px-5">
          <Breadcrumb />
          <div className="flex items-center gap-4">
            <SeasonChip />
            <WallpaperControl />
          </div>
        </div>

        <div className="relative min-h-0 flex-1">
          <main className="absolute inset-0" hidden={page !== 'home'}>
            {/* Night sky over asphalt, and the floodlight's pool under the globe. */}
            <div aria-hidden className="absolute inset-0 bg-[radial-gradient(50%_60%_at_50%_45%,#1b2430_0%,transparent_70%)] max-[1280px]:left-[340px]" />
            <div
              aria-hidden
              className="absolute left-1/2 top-[58%] max-[1280px]:left-[calc(50%+170px)] aspect-square w-[min(62vh,36vw)] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(245_248_255/0.07),transparent)]"
            />
            <div
              className={`absolute inset-0 transition-opacity duration-[1200ms] ease-out-quint max-[1280px]:left-[340px] ${ready ? 'opacity-100' : 'opacity-0'}`}
            >
              <GlobeCanvas onReady={onReady} onError={onError} paused={page !== 'home'} ground="clear" />
            </div>

            {error && (
              <div role="alert" className="absolute inset-x-0 top-1/2 mx-auto w-fit -translate-y-1/2 rounded-panel border border-line bg-surface px-5 py-4 text-sm text-ink-muted shadow-panel">
                Earth imagery could not be loaded ({error}). Run <code className="font-mono text-ink">npm run assets</code> and restart.
              </div>
            )}

            {ready && (
              // Two columns beside the globe; in a narrow window one column on the left, with the
              // globe beside it. The columns are unpositioned, so a widget dragged out of its column
              // is placed against <main>, like every widget with a saved position.
              <div className="pointer-events-none flex h-full justify-between gap-5 p-5 max-[1280px]:w-fit max-[1280px]:flex-col max-[1280px]:justify-start max-[1280px]:gap-4 max-[1280px]:overflow-y-auto max-[1280px]:[scrollbar-width:none]">
                <div className="flex min-h-0 flex-col gap-4 overflow-y-auto [scrollbar-width:none] max-[1280px]:contents">
                  <CountdownPill />
                  <NewsPanel />
                </div>
                <div className="flex min-h-0 flex-col gap-4 overflow-y-auto [scrollbar-width:none] max-[1280px]:contents">
                  <ResultsPanel />
                  <StandingsPanel />
                </div>
                <CircuitCard />
              </div>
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
  const view = useSuite((s) => s.view);
  return <h1 className="text-[17px] font-semibold">{page === 'home' ? 'Home' : view === 'replay' ? 'Replay' : 'Races'}</h1>;
}

/** Where the season stands: the round under way or next, or that the season is over. */
function SeasonChip() {
  const focus = useCalendar((s) => s.focus);
  const season = useCalendar((s) => s.season);
  if (!season) return null;
  const total = season.rounds.length;
  const text = focus
    ? focus.live
      ? `${focus.round.season} · Round ${focus.round.round} of ${total} · this weekend`
      : `Next: ${focus.round.season} · Round ${focus.round.round} of ${total}`
    : `${season.season} season complete`;
  return <span className="rounded-full border border-line-strong px-2.5 py-0.5 text-[13px] text-ink-muted">{text}</span>;
}

/** A rail destination: icon over label; the current one is floodlit and kerb-marked. */
function RailItem({
  icon,
  label,
  current,
  expanded,
  title,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  current: boolean;
  expanded?: boolean;
  title?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-current={current && expanded === undefined ? 'page' : undefined}
      aria-expanded={expanded}
      onClick={onClick}
      data-current={current || undefined}
      className="relative grid justify-items-center gap-1 rounded-lg px-1 py-2.5 text-[12px] text-ink-muted transition-[color,background-color,transform] duration-150 ease-out-strong [font-stretch:87.5%] hover:bg-surface hover:text-ink active:scale-[0.97] data-current:flood data-current:bg-surface data-current:text-ink aria-expanded:flood aria-expanded:bg-surface aria-expanded:text-ink [&_svg]:size-[18px] [&_svg]:stroke-[1.75]"
    >
      {icon}
      {label}
      {current && <span className="kerb-x absolute inset-x-[22px] bottom-[3px] h-[3px]" aria-hidden />}
    </button>
  );
}
