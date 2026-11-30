/**
 * Rolling frame statistics, written by PerfSampler inside the render loop and
 * read by the overlay on a timer. A plain mutable object: no React state, so
 * sampling never causes re-renders.
 */
export interface PerfSnapshot {
  fps: number;
  /** Mean interval between presented frames (ms). */
  frameMs: number;
  /** 99th-percentile frame interval (ms): the judder indicator. */
  p99FrameMs: number;
  /** Frames in the window whose interval exceeded 1.5x the mean. */
  longFrames: number;
  /** CPU time spent issuing the scene render (ms, mean). Not GPU time. */
  renderCpuMs: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  programs: number;
  dpr: number;
  width: number;
  height: number;
  gpu: string;
  frameloop: string;
}

const WINDOW = 240; // frames

export class PerfStats {
  private intervals = new Float64Array(WINDOW);
  private renderTimes = new Float64Array(WINDOW);
  private count = 0;
  private head = 0;
  readonly snapshot: PerfSnapshot = {
    fps: 0, frameMs: 0, p99FrameMs: 0, longFrames: 0, renderCpuMs: 0,
    drawCalls: 0, triangles: 0, geometries: 0, textures: 0, programs: 0,
    dpr: 1, width: 0, height: 0, gpu: 'unknown', frameloop: 'always',
  };

  record(intervalMs: number, renderMs: number): void {
    this.intervals[this.head] = intervalMs;
    this.renderTimes[this.head] = renderMs;
    this.head = (this.head + 1) % WINDOW;
    this.count = Math.min(this.count + 1, WINDOW);
  }

  reset(): void {
    this.count = 0;
    this.head = 0;
  }

  /** Recomputes the aggregate fields of `snapshot` from the window. */
  summarize(): PerfSnapshot {
    const n = this.count;
    const s = this.snapshot;
    if (n === 0) return s;
    const sorted = Array.from(this.intervals.subarray(0, n)).sort((a, b) => a - b);
    let sum = 0;
    let rsum = 0;
    for (let i = 0; i < n; i++) {
      sum += this.intervals[i]!;
      rsum += this.renderTimes[i]!;
    }
    const mean = sum / n;
    s.frameMs = mean;
    s.fps = mean > 0 ? 1000 / mean : 0;
    s.p99FrameMs = sorted[Math.min(n - 1, Math.floor(n * 0.99))]!;
    s.longFrames = sorted.filter((v) => v > mean * 1.5).length;
    s.renderCpuMs = rsum / n;
    return s;
  }
}

export const perfStats = new PerfStats();

declare global {
  interface Window {
    /** Exposed for automated measurement (CDP / devtools). Read-only use. */
    __RACEORBIT_PERF__?: PerfStats;
  }
}
if (typeof window !== 'undefined') window.__RACEORBIT_PERF__ = perfStats;
