import { useEffect, useMemo } from 'react';
import type { RaceFixture } from '../../domain/race';
import { leaderLapAt, replayRange, trackStatusAt, type ReplayData, type TrackStatus } from '../../domain/replay';
import { raceKey } from '../../state/raceStore';
import { REPLAY_SPEEDS, useReplayClock, useReplayData } from '../../state/replayStore';
import { useSuite } from '../../state/suiteStore';
import { useAppVisible } from '../../platform/windowVisibility';
import { MomentTicks, Moments } from './Moments';
import { Battles, DriverHeader, Radio, Sectors, Tower, Weather } from './Panels';
import { Telemetry } from './Telemetry';
import { TrackMap } from './TrackMap';

/** Race replay: downloads the replay data on first use, then plays it back. */
export function Replay({ race }: { race: RaceFixture }) {
  const key = raceKey(race.season, race.round);
  const data = useReplayData((s) => s.replays[key]);
  const status = useReplayData((s) => s.status[key]);
  const error = useReplayData((s) => s.errors[key]);
  const progress = useReplayData((s) => s.progress[key]);
  const load = useReplayData((s) => s.load);

  useEffect(() => {
    if (!data && status === undefined) void load(race);
  }, [data, status, load, race]);

  if (data) return <Dashboard key={key} race={race} data={data} />;
  const busy = status === undefined || status === 'loading';
  return (
    <div role="status" className="grid justify-items-start gap-3 rounded-panel border border-line bg-surface p-5 text-ink-muted shadow-panel">
      {busy ? (
        <>
          <p>Downloading the replay from OpenF1 (car positions, running order, intervals, weather and team radio). It is saved on this computer for next time.</p>
          {progress && <progress className="w-72" value={progress[0]} max={progress[1]} aria-label="Replay download progress" />}
        </>
      ) : (
        <>
          <p>{status === 'failed' ? `The replay could not be downloaded. Check the connection and try again.${error ? ` (${error})` : ''}` : error}</p>
          <button type="button" onClick={() => void load(race)} className="rounded-lg bg-ink px-3 py-1.5 text-[13px] font-semibold text-void transition-[background-color,transform] duration-150 ease-out-strong hover:bg-white active:scale-[0.97]">
            Try again
          </button>
        </>
      )}
    </div>
  );
}

function Dashboard({ race, data }: { race: RaceFixture; data: ReplayData }) {
  const range = useMemo(() => replayRange(race), [race]);
  const playing = useReplayClock((s) => s.playing);

  // Minimised or hidden: pause, so the race does not run on unseen and nothing draws.
  const visible = useAppVisible();
  useEffect(() => {
    if (!visible) useReplayClock.setState({ playing: false });
  }, [visible]);

  // A new race starts paused at lights out, following the winner. Keyed on the race, not the
  // fixture object: refreshing the same race from OpenF1 keeps the replay where it is.
  const raceId = raceKey(race.season, race.round);
  useEffect(() => {
    const winner = race.classification.find((r) => r.position === 1)?.number ?? race.drivers[0]?.number ?? null;
    // Follow the driver picked elsewhere in Race Explorer, if any.
    const picked = useSuite.getState().driver;
    const follow = picked != null && race.drivers.some((d) => d.number === picked) ? picked : winner;
    useReplayClock.setState({ time: range.start, playing: false, focus: follow });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [raceId]);

  // The followed driver is shared with the other race views.
  const focus = useReplayClock((s) => s.focus);
  useEffect(() => {
    if (focus != null) useSuite.getState().setDriver(focus);
  }, [focus]);

  // Playback: advance the clock by real time x speed each frame; stop at the end.
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let prev = performance.now();
    const tick = (now: number) => {
      const { time, speed } = useReplayClock.getState();
      const next = time + ((now - prev) / 1000) * speed;
      prev = now;
      if (next >= range.end) {
        useReplayClock.setState({ time: range.end, playing: false });
        return;
      }
      useReplayClock.setState({ time: next });
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, range.end]);

  // Space plays / pauses, arrows step 5 s (Shift: 30 s), [ and ] change the followed driver.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target instanceof Element ? e.target : null;
      if (e.ctrlKey || e.altKey || e.metaKey || target?.closest('input, select, textarea, audio')) return;
      const clock = useReplayClock.getState();
      const seek = (d: number) => clock.setTime(Math.min(range.end, Math.max(range.start, clock.time + d)));
      if (e.code === 'Space' && !target?.closest('button')) clock.setPlaying(!clock.playing);
      else if (e.key === 'ArrowLeft') seek(e.shiftKey ? -30 : -5);
      else if (e.key === 'ArrowRight') seek(e.shiftKey ? 30 : 5);
      else if (e.key === '[' || e.key === ']') {
        const order = race.classification.map((r) => r.number);
        const i = order.indexOf(clock.focus ?? -1);
        clock.setFocus(order[(i + (e.key === ']' ? 1 : order.length - 1)) % order.length] ?? null);
      } else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [race, range]);

  return (
    <div className="grid gap-3">
      <Transport race={race} range={range} />
      <Moments race={race} />
      <div className="grid grid-cols-[290px_minmax(0,1fr)_330px] gap-3 max-[1280px]:grid-cols-[270px_minmax(0,1fr)] max-[880px]:grid-cols-1">
        <div className="grid content-start gap-3">
          <DriverHeader race={race} data={data} />
          <Tower race={race} data={data} />
        </div>
        <div className="grid content-start gap-3">
          <TrackMap race={race} data={data} />
          <div className="grid grid-cols-2 gap-3 max-[1100px]:grid-cols-1">
            <Battles race={race} data={data} />
            <Weather data={data} />
          </div>
        </div>
        <div className="grid content-start gap-3 max-[1280px]:col-span-2 max-[1280px]:grid-cols-2 max-[880px]:col-span-1 max-[880px]:grid-cols-1">
          <Telemetry race={race} />
          <div className="grid content-start gap-3">
            <Sectors race={race} />
            <Radio race={race} data={data} />
          </div>
        </div>
      </div>
      <p className="text-[12px] text-ink-faint">
        Replay of recorded timing data from OpenF1. Keys: Space play/pause · ← → 5 s (Shift 30 s) · [ ] previous / next driver.
      </p>
    </div>
  );
}

const STATUS: Record<TrackStatus, [label: string, className: string]> = {
  green: ['Green', 'bg-live/15 text-live'],
  SC: ['Safety car', 'bg-medium/20 text-medium'],
  VSC: ['Virtual safety car', 'bg-medium/20 text-medium'],
  RED: ['Red flag', 'bg-accent/20 text-accent'],
  chequered: ['Chequered flag', 'bg-ink/15 text-ink'],
};

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function Transport({ race, range }: { race: RaceFixture; range: { start: number; end: number } }) {
  const time = useReplayClock((s) => s.time);
  const playing = useReplayClock((s) => s.playing);
  const speed = useReplayClock((s) => s.speed);
  const { setTime, setPlaying, setSpeed } = useReplayClock.getState();
  const lap = Math.min(race.totalLaps, Math.max(1, leaderLapAt(race, time)));
  const [label, badge] = STATUS[trackStatusAt(race, time)];

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-panel border border-line bg-surface px-3 py-2 shadow-panel">
      <button
        type="button"
        onClick={() => setPlaying(!playing)}
        className="w-20 rounded-md bg-ink px-3 py-1.5 text-[13px] font-semibold text-void transition-[background-color,transform] duration-150 ease-out-strong hover:bg-white active:scale-[0.97]"
      >
        {playing ? 'Pause' : 'Play'}
      </button>
      <div role="group" aria-label="Playback speed" className="flex rounded-md border border-line-strong p-0.5">
        {REPLAY_SPEEDS.map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={speed === s}
            onClick={() => setSpeed(s)}
            className="rounded px-2 py-0.5 font-mono text-[12px] text-ink-muted transition-colors duration-150 ease-out-strong hover:text-ink aria-pressed:flood aria-pressed:flood-edge aria-pressed:bg-surface-raised aria-pressed:text-ink"
          >
            {s}×
          </button>
        ))}
      </div>
      <span className="font-mono text-[15px] tabular-nums">{formatClock(time - range.start)}</span>
      <span className="text-[12px] text-ink-muted">
        Lap {lap}/{race.totalLaps}
      </span>
      <span className={`rounded px-2 py-0.5 text-[12px] font-semibold ${badge}`}>{label}</span>
      <div className="relative min-w-[220px] flex-1">
        {/* Neutralised periods, placed by the leader's lap times. */}
        <NeutralisedMarks race={race} range={range} />
        <MomentTicks race={race} range={range} />
        <input
          type="range"
          aria-label="Replay time"
          min={range.start}
          max={range.end}
          step={1}
          value={time}
          onChange={(e) => setTime(Number(e.target.value))}
          className="relative w-full accent-ink"
        />
      </div>
    </div>
  );
}

function NeutralisedMarks({ race, range }: { race: RaceFixture; range: { start: number; end: number } }) {
  const winner = race.classification.find((r) => r.position === 1)?.number;
  const starts = winner != null ? race.laps[winner]?.starts : undefined;
  if (!starts) return null;
  const pct = (t: number) => `${((t - range.start) * 100) / Math.max(1, range.end - range.start)}%`;
  return (
    <>
      {race.neutralised.map((n) => {
        const from = starts[n.startLap - 1];
        const to = starts[n.endLap] ?? from;
        if (from == null || to == null) return null;
        return (
          <span
            key={`${n.kind}-${n.startLap}`}
            title={`${STATUS[n.kind][0]}, laps ${n.startLap}–${n.endLap}`}
            className={`absolute -top-1 h-1 rounded ${n.kind === 'RED' ? 'bg-kerb' : 'bg-sodium'}`}
            style={{ left: pct(from), width: `max(3px, calc(${pct(to)} - ${pct(from)}))` }}
          />
        );
      })}
    </>
  );
}
