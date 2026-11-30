import { describe, expect, it } from 'vitest';
import {
  clampOpacity,
  clampPosition,
  defaultLayout,
  EDGE_MARGIN,
  KEY_STEP_LARGE_PX,
  KEY_STEP_PX,
  MIN_OPACITY,
  nudgePosition,
  sanitizeLayout,
  WIDGET_IDS,
} from './layout';

const viewport = { w: 1440, h: 900 };
const size = { w: 300, h: 200 };

describe('clampPosition (drag clamping)', () => {
  it('leaves a position inside the viewport unchanged', () => {
    expect(clampPosition({ x: 400, y: 300 }, size, viewport)).toEqual({ x: 400, y: 300 });
  });

  it('keeps the widget inside the left/top margin', () => {
    expect(clampPosition({ x: -500, y: -20 }, size, viewport)).toEqual({ x: EDGE_MARGIN, y: EDGE_MARGIN });
  });

  it('keeps the whole widget inside the right/bottom margin', () => {
    expect(clampPosition({ x: 5000, y: 5000 }, size, viewport)).toEqual({
      x: viewport.w - size.w - EDGE_MARGIN,
      y: viewport.h - size.h - EDGE_MARGIN,
    });
  });

  it('re-clamps a saved position after the window shrinks', () => {
    const saved = { x: 1100, y: 650 };
    expect(clampPosition(saved, size, { w: 800, h: 600 })).toEqual({ x: 800 - 300 - EDGE_MARGIN, y: 600 - 200 - EDGE_MARGIN });
  });

  it('pins a widget larger than the viewport to the top-left margin', () => {
    expect(clampPosition({ x: 50, y: 50 }, { w: 2000, h: 1200 }, viewport)).toEqual({ x: EDGE_MARGIN, y: EDGE_MARGIN });
  });

  it('rounds to whole pixels', () => {
    expect(clampPosition({ x: 100.6, y: 200.4 }, size, viewport)).toEqual({ x: 101, y: 200 });
  });
});

describe('nudgePosition (keyboard move)', () => {
  const size = { w: 300, h: 200 };
  const vp = { w: 1280, h: 800 };

  it('moves one step per arrow key, a large step with Shift', () => {
    const p = { x: 400, y: 300 };
    expect(nudgePosition(p, 'ArrowLeft', false, size, vp)).toEqual({ x: 400 - KEY_STEP_PX, y: 300 });
    expect(nudgePosition(p, 'ArrowRight', false, size, vp)).toEqual({ x: 400 + KEY_STEP_PX, y: 300 });
    expect(nudgePosition(p, 'ArrowUp', true, size, vp)).toEqual({ x: 400, y: 300 - KEY_STEP_LARGE_PX });
    expect(nudgePosition(p, 'ArrowDown', true, size, vp)).toEqual({ x: 400, y: 300 + KEY_STEP_LARGE_PX });
  });

  it('stays inside the window margin', () => {
    expect(nudgePosition({ x: EDGE_MARGIN + 3, y: 300 }, 'ArrowLeft', true, size, vp)).toEqual({ x: EDGE_MARGIN, y: 300 });
    expect(nudgePosition({ x: 400, y: vp.h - size.h - EDGE_MARGIN }, 'ArrowDown', false, size, vp)).toEqual({
      x: 400,
      y: vp.h - size.h - EDGE_MARGIN,
    });
  });

  it('ignores other keys', () => {
    expect(nudgePosition({ x: 400, y: 300 }, 'Enter', false, size, vp)).toBeNull();
  });
});

describe('layout model', () => {
  it('defaults: every widget visible, expanded, unplaced', () => {
    const l = defaultLayout();
    expect(Object.keys(l)).toEqual([...WIDGET_IDS]);
    for (const id of WIDGET_IDS) expect(l[id]).toMatchObject({ pos: null, visible: true, compact: false });
  });

  it('clampOpacity bounds the value and rejects NaN', () => {
    expect(clampOpacity(0)).toBe(MIN_OPACITY);
    expect(clampOpacity(2)).toBe(1);
    expect(clampOpacity(Number.NaN)).toBe(defaultLayout().news.opacity);
  });

  it('sanitizeLayout keeps valid fields, defaults invalid ones, drops unknown widgets', () => {
    const l = sanitizeLayout({
      timing: { pos: { x: 10, y: 20 }, visible: false, compact: true, opacity: 0.1 },
      news: { pos: { x: 'a', y: 2 }, visible: 'yes', opacity: null },
      weather: { visible: false },
    });
    expect(l.timing).toEqual({ pos: { x: 10, y: 20 }, visible: false, compact: true, opacity: MIN_OPACITY });
    expect(l.news).toEqual(defaultLayout().news);
    expect('weather' in l).toBe(false);
    expect(l.countdown).toEqual(defaultLayout().countdown);
  });

  it('sanitizeLayout survives garbage', () => {
    expect(sanitizeLayout(null)).toEqual(defaultLayout());
    expect(sanitizeLayout('x')).toEqual(defaultLayout());
  });
});
