import { describe, expect, it } from 'vitest';
import { PerfStats } from './perfStats';

describe('PerfStats', () => {
  it('computes fps, mean, p99 and long frames over the window', () => {
    const p = new PerfStats();
    for (let i = 0; i < 99; i++) p.record(1000 / 60, 0.5);
    p.record(50, 0.5);
    const s = p.summarize();
    expect(s.frameMs).toBeCloseTo((99 * (1000 / 60) + 50) / 100, 5);
    expect(s.p99FrameMs).toBe(50);
    expect(s.longFrames).toBe(1);
    expect(s.renderCpuMs).toBeCloseTo(0.5);
  });

  it('keeps only the most recent 240 frames', () => {
    const p = new PerfStats();
    for (let i = 0; i < 240; i++) p.record(100, 0);
    for (let i = 0; i < 240; i++) p.record(10, 0);
    expect(p.summarize().fps).toBeCloseTo(100);
  });
});
