import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { GlobeCanvas } from '../globe/GlobeCanvas';
import { formatCountdown } from '../app/countdown';
import { F1_SEASONS } from '../data/calendars';
import { findCircuit } from '../data/circuits';
import type { StandingRow } from '../data/jolpica';
import { formatRoundDates } from '../domain/calendar';
import { startCalendarClock, useCalendar } from '../state/calendarStore';
import { resultKey, startF1DataRefresh, useF1Data } from '../state/f1DataStore';
import { featuredLocationFor, holdFeatured } from '../state/featuredSession';
import { freshnessLabel, latestFinishedRound } from './wallpaperView';

/**
 * Read-only live-wallpaper view: the globe plus fixed widgets in a right-hand
 * column (clear of the desktop icons on the left and of the taskbar). No input:
 * the desktop host shows it behind the icons.
 */
export function WallpaperApp() {
  const [ready, setReady] = useState(false);
  const onReady = useCallback(() => setReady(true), []);
  const onError = useCallback(() => {}, []);

  // As in App: the current/next round's circuit is featured while it exists.
  const focusRound = useCalendar((s) => s.focus?.round);
  const featured = useMemo(() => (focusRound ? featuredLocationFor(focusRound) : null), [focusRound]);
  useEffect(() => (ready && featured ? holdFeatured(featured) : undefined), [ready, featured]);

  const dataSeason = useCalendar((s) => s.rounds[0]?.season);
  useEffect(() => startCalendarClock(F1_SEASONS), []);
  useEffect(() => (dataSeason ? startF1DataRefresh(dataSeason) : undefined), [dataSeason]);

  const rounds = useCalendar((s) => s.rounds);
  const focus = useCalendar((s) => s.focus);
  const standings = useF1Data((s) => s.standings);
  const last = latestFinishedRound(rounds, focus, standings);

  // standings.fetchedAt re-runs this on each refresh; the store skips fresh data.
  useEffect(() => {
    if (last) void useF1Data.getState().loadResults(last);
  }, [last, standings?.fetchedAt]);

  // Back online or on screen again: refresh now (still behind the store's 10 min guard).
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    if (!dataSeason) return;
    const refresh = () => {
      setOnline(navigator.onLine);
      if (document.hidden || !navigator.onLine) return;
      const data = useF1Data.getState();
      void data.refreshStandings(dataSeason);
      const { rounds: r, focus: f } = useCalendar.getState();
      const round = latestFinishedRound(r, f, data.standings);
      if (round) void data.loadResults(round);
    };
    const goOffline = () => setOnline(false);
    window.addEventListener('online', refresh);
    window.addEventListener('offline', goOffline);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.removeEventListener('online', refresh);
      window.removeEventListener('offline', goOffline);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [dataSeason]);

  return (
    <main className="relative h-full w-full bg-void" aria-label="RaceOrbit live wallpaper">
      <div
        className={`absolute inset-0 transition-opacity duration-[1200ms] ease-out-quint ${ready ? 'opacity-100' : 'opacity-0'}`}
      >
        <GlobeCanvas onReady={onReady} onError={onError} />
      </div>

      {/* Right column; bottom stays above a ~48 px taskbar. */}
      <aside className="pointer-events-none absolute bottom-[72px] right-7 top-6 flex w-[300px] flex-col gap-3 overflow-hidden">
        <Countdown />
        <LastRace roundKey={last ? resultKey(last.season, last.round) : undefined} name={last?.name} number={last?.round} />
        <StandingsCard />
        <Footer online={online} roundKey={last ? resultKey(last.season, last.round) : undefined} />
      </aside>
    </main>
  );
}

function Card({ title, meta, children }: { title: string; meta?: string | undefined; children: ReactNode }) {
  return (
    <section aria-label={title} className="rounded-panel border border-line bg-surface/85 px-4 py-3 shadow-panel">
      <header className="flex items-center justify-between gap-2">
        <h2 className="truncate text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">{title}</h2>
        {meta && <span className="shrink-0 text-[10px] uppercase tracking-[0.12em] text-ink-faint">{meta}</span>}
      </header>
      {children}
    </section>
  );
}

/** CountdownPill's text and ticking, laid out as a card. */
function Countdown() {
  const focus = useCalendar((s) => s.focus);
  const season = useCalendar((s) => s.season?.season);
  const timeRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!focus) return;
    const target = focus.live ? focus.endsAt : focus.startsAt;
    const tick = () => {
      if (timeRef.current) timeRef.current.textContent = formatCountdown(target - Date.now());
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [focus]);

  if (season === undefined) return null;
  if (!focus) {
    return (
      <Card title={`F1 ${season}`}>
        <p className="mt-1.5 text-[15px] text-ink">Season complete</p>
      </Card>
    );
  }

  const { round, live } = focus;
  const circuit = findCircuit(round.circuitId);
  return (
    <section
      role="status"
      aria-label={live ? 'Race weekend under way' : 'Next race weekend'}
      className="rounded-panel border border-line bg-surface/85 px-4 py-3 shadow-panel"
    >
      {live ? (
        <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-live">
          <span className="h-1.5 w-1.5 rounded-full bg-live" aria-hidden />
          This weekend · R{round.round}
        </span>
      ) : (
        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">Next · R{round.round}</span>
      )}
      <p className="mt-1 truncate font-display text-[17px] font-semibold text-ink">{round.name}</p>
      <p className="truncate text-[12px] text-ink-muted">
        {circuit?.name ?? round.circuitId} · {formatRoundDates(round)}
      </p>
      <p className="mt-2 flex items-baseline gap-2">
        <span className="text-[11px] uppercase tracking-[0.14em] text-ink-faint">{live ? 'Ends in' : 'Starts in'}</span>
        <span ref={timeRef} className="font-mono text-[20px] text-ink" />
      </p>
    </section>
  );
}

function LastRace({ roundKey, name, number }: { roundKey: string | undefined; name: string | undefined; number: number | undefined }) {
  const result = useF1Data((s) => (roundKey ? s.results[roundKey] : undefined));
  const status = useF1Data((s) => (roundKey ? s.resultStatus[roundKey] : undefined));
  if (!roundKey) return null;
  const [winner, ...rest] = result?.rows.slice(0, 3) ?? [];

  return (
    <Card title="Last race" meta={number ? `R${number}` : undefined}>
      <p className="mt-1 truncate text-[12px] text-ink-muted">{name}</p>
      {winner ? (
        <>
          <p className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-[11px] text-accent">P1</span>
            <span className="min-w-0 flex-1 truncate font-display text-[16px] font-semibold text-ink">{winner.name}</span>
          </p>
          <p className="truncate pl-7 text-[11px] text-ink-faint">{winner.team}</p>
          <ol className="mt-1.5 text-[12.5px] text-ink">
            {rest.map((r) => (
              <Row key={r.position} position={`P${r.position}`} name={r.name} detail={r.team} value={r.time} />
            ))}
          </ol>
        </>
      ) : (
        <p className="mt-1.5 text-[12.5px] text-ink-muted">
          {status === 'unpublished'
            ? 'Results not published yet.'
            : status === 'failed'
              ? 'Results unavailable.'
              : status === 'mismatch'
                ? 'Results unavailable for this round.'
                : 'Loading…'}
        </p>
      )}
    </Card>
  );
}

function StandingsCard() {
  const standings = useF1Data((s) => s.standings);
  return (
    <Card title="Standings" meta={standings ? `${standings.season} · After R${standings.round}` : undefined}>
      {standings ? (
        <>
          <Top3 label="Drivers" rows={standings.drivers} />
          <Top3 label="Constructors" rows={standings.constructors} />
        </>
      ) : (
        <p className="mt-1.5 text-[12.5px] text-ink-muted">Loading…</p>
      )}
    </Card>
  );
}

function Top3({ label, rows }: { label: string; rows: readonly StandingRow[] }) {
  return (
    <div className="mt-2">
      <h3 className="text-[10px] uppercase tracking-[0.12em] text-ink-faint">{label}</h3>
      <ol aria-label={`Top 3 ${label.toLowerCase()}`} className="mt-0.5 text-[12.5px] text-ink">
        {rows.slice(0, 3).map((r) => (
          <Row key={r.position} position={r.position} name={r.name} detail={r.team} value={r.points} />
        ))}
      </ol>
    </div>
  );
}

function Row({ position, name, detail, value }: { position: string; name: string; detail?: string | undefined; value: string }) {
  return (
    <li className="flex h-6 items-center gap-2">
      <span className="w-6 shrink-0 text-right font-mono text-[11px] text-ink-faint">{position}</span>
      <span className="min-w-0 flex-1 truncate">
        {name}
        {detail && <span className="text-[11px] text-ink-faint"> · {detail}</span>}
      </span>
      <span className="shrink-0 font-mono text-[11.5px] text-ink-muted">{value}</span>
    </li>
  );
}

function Footer({ online, roundKey }: { online: boolean; roundKey: string | undefined }) {
  const standingsAt = useF1Data((s) => s.standings?.fetchedAt);
  const resultAt = useF1Data((s) => (roundKey ? s.results[roundKey]?.fetchedAt : undefined));
  const failed = useF1Data((s) => s.standingsFailed || (roundKey !== undefined && s.resultStatus[roundKey] === 'failed'));
  return (
    <p className="px-1 text-[10px] leading-snug text-ink-faint [text-shadow:0_1px_2px_rgb(0_0_0/0.8)]">
      <span className={!online || failed ? 'text-accent' : undefined}>
        {freshnessLabel([standingsAt, resultAt], !online || failed)}
      </span>
      <span className="block">Data: Jolpica-F1 · CC BY-NC-SA 4.0</span>
    </p>
  );
}
