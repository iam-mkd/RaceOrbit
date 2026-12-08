import { useEffect, useRef } from 'react';
import { COMPOUND_LABEL, type RaceFixture } from '../../domain/race';
import { lapAt, MAX_SAMPLE_GAP_S, telemetryAt, tyreAt, type CarTrace } from '../../domain/replay';
import { carKey, useReplayClock, useReplayData } from '../../state/replayStore';
import { Panel, useReplayTime } from './ui';
import { useAppVisible } from '../../platform/windowVisibility';

/** Wait after the followed driver changes before downloading its telemetry. */
const FOCUS_SETTLE_MS = 600;

/** Seconds of telemetry shown in the strips, up to the replay time. */
const WINDOW_S = 30;

const STRIPS: { label: string; colour: string; value: (c: CarTrace, i: number) => number; max: number }[] = [
  { label: 'Throttle', colour: '#22b35e', value: (c, i) => c.throttle[i]!, max: 100 },
  { label: 'Brake', colour: '#ff6b5e', value: (c, i) => c.brake[i]!, max: 100 },
  { label: 'Speed', colour: '#edeff2', value: (c, i) => c.speed[i]!, max: 360 },
  { label: 'Gear', colour: '#f2c230', value: (c, i) => c.gear[i]!, max: 8 },
];

/** The followed car's telemetry: readouts and the last 30 s as strips. Downloaded per car on demand. */
export function Telemetry({ race }: { race: RaceFixture }) {
  const focus = useReplayClock((s) => s.focus);
  const key = focus != null ? carKey(race, focus) : '';
  const car = useReplayData((s) => s.cars[key]);
  const status = useReplayData((s) => s.status[key]);
  const error = useReplayData((s) => s.errors[key]);
  const loadCar = useReplayData((s) => s.loadCar);
  const time = useReplayTime(200);

  // Downloads once the followed driver settles, so stepping through the field with [ ] does not
  // fetch every car passed on the way. A failure waits for "Try again".
  useEffect(() => {
    if (focus == null || car || status !== undefined) return;
    const timer = setTimeout(() => void loadCar(race, focus), FOCUS_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [focus, car, status, loadCar, race]);

  const now = telemetryAt(car, time);
  const lap = focus != null ? Math.max(1, lapAt(race, focus, time)) : 1;
  const tyre = focus != null ? tyreAt(race, focus, lap) : null;

  return (
    <Panel title="Telemetry" meta={car ? 'Car data' : undefined}>
      <div className="mb-3 grid grid-cols-3 gap-2">
        <Readout label="Speed" value={now ? String(now.speed) : '—'} unit="km/h" big />
        <Readout label="Gear · RPM" value={now ? `${now.gear} · ${now.rpm}` : '—'} />
        <Readout
          label="Tyre"
          value={tyre ? (COMPOUND_LABEL[tyre.compound] ?? tyre.compound) : '—'}
          unit={tyre?.age != null ? `${tyre.age} laps` : undefined}
        />
      </div>
      <div className="mb-2 flex gap-2 text-[12px]">
        <span className={`rounded px-1.5 py-0.5 ${now?.drs ? 'bg-live/20 text-live' : 'bg-surface-raised text-ink-muted'}`}>DRS</span>
        <span className={`rounded px-1.5 py-0.5 ${now?.brake ? 'bg-accent/20 text-accent' : 'bg-surface-raised text-ink-faint'}`}>Brake</span>
      </div>
      {car ? (
        <Strips car={car} />
      ) : (
        <div role="status" className="grid justify-items-start gap-2 text-[13px] text-ink-muted">
          {status === undefined || status === 'loading' ? (
            <p>Downloading this car’s telemetry…</p>
          ) : (
            <>
              <p>Telemetry could not be downloaded.{error ? ` (${error})` : ''}</p>
              <button
                type="button"
                onClick={() => focus != null && void loadCar(race, focus)}
                className="rounded-md border border-line px-2.5 py-1 text-[12px] text-ink hover:bg-surface-raised"
              >
                Try again
              </button>
            </>
          )}
        </div>
      )}
    </Panel>
  );
}

function Readout({ label, value, unit, big }: { label: string; value: string; unit?: string; big?: boolean }) {
  return (
    <div className="min-w-0 rounded-md border border-line bg-surface-raised px-2 py-1.5">
      <p className="text-[12px] text-ink-muted">{label}</p>
      <p className={`truncate whitespace-nowrap font-display font-semibold tabular-nums ${big ? 'text-[30px] leading-tight [font-stretch:87.5%]' : 'text-[17px] leading-snug'}`}>
        {value}
        {unit && <span className="ml-1 text-[12px] font-normal text-ink-muted">{unit}</span>}
      </p>
    </div>
  );
}

function Strips({ car }: { car: CarTrace }) {
  const ref = useRef<HTMLCanvasElement>(null);
  // The draw loop stops while the window is minimised or hidden, and redraws on return.
  const visible = useAppVisible();
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!visible || !canvas || !ctx) return;
    let frame = 0;
    let last = NaN;
    let lastSize = '';
    const draw = () => {
      frame = requestAnimationFrame(draw);
      const time = useReplayClock.getState().time;
      const dpr = window.devicePixelRatio || 1;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const size = `${width}x${height}x${dpr}`;
      if (time === last && size === lastSize) return;
      last = time;
      if (size !== lastSize) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        lastSize = size;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      const rowH = height / STRIPS.length;
      const labelW = 62;
      const x = (t: number) => labelW + ((t - (time - WINDOW_S)) / WINDOW_S) * (width - labelW);
      // Samples in the window (one either side, so lines reach the edges).
      let i0 = 0;
      while (i0 < car.t.length && car.t[i0]! < time - WINDOW_S) i0++;
      i0 = Math.max(0, i0 - 1);
      ctx.font = '600 10px "Segoe UI Variable Text", "Segoe UI", sans-serif';
      STRIPS.forEach((s, row) => {
        const top = row * rowH + 4;
        const h = rowH - 10;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
        ctx.fillRect(labelW, top, width - labelW, h);
        ctx.fillStyle = '#a9afb8';
        ctx.fillText(s.label, 0, top + h / 2 + 3);
        ctx.strokeStyle = s.colour;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        let joined = false;
        for (let i = i0; i < car.t.length && car.t[i]! <= time; i++) {
          // A gap in the recording stays a gap.
          if (i > i0 && car.t[i]! - car.t[i - 1]! > MAX_SAMPLE_GAP_S) joined = false;
          const px = Math.max(labelW, x(car.t[i]!));
          const py = top + h - (Math.min(s.max, s.value(car, i)) / s.max) * h;
          if (joined) ctx.lineTo(px, py);
          else ctx.moveTo(px, py);
          joined = true;
        }
        ctx.stroke();
      });
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [car, visible]);
  return <canvas ref={ref} role="img" aria-label="Throttle, brake, speed and gear over the last 30 seconds" className="block h-[200px] w-full" />;
}
