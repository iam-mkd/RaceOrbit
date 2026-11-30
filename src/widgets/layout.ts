/** Pure widget-layout model: defaults, sanitising and drag clamping. No DOM. */

export const WIDGET_IDS = ['countdown', 'timing', 'news', 'circuit', 'standings', 'results'] as const;
export type WidgetId = (typeof WIDGET_IDS)[number];

export const WIDGET_LABEL: Record<WidgetId, string> = {
  countdown: 'Countdown',
  timing: 'Timing',
  news: 'News',
  circuit: 'Circuit card',
  standings: 'Standings',
  results: 'Race results',
};

export interface Point {
  x: number;
  y: number;
}

export interface WidgetLayout {
  /** Top-left in CSS px. Null = the widget's default anchored placement. */
  pos: Point | null;
  visible: boolean;
  compact: boolean;
  /** Panel background opacity (text stays opaque), MIN_OPACITY..1. */
  opacity: number;
}

export type Layout = Record<WidgetId, WidgetLayout>;

export const MIN_OPACITY = 0.3;
/** Gap kept between a dragged widget and the window edge. */
export const EDGE_MARGIN = 8;

export function defaultWidgetLayout(): WidgetLayout {
  return { pos: null, visible: true, compact: false, opacity: 0.95 };
}

export function defaultLayout(): Layout {
  return Object.fromEntries(WIDGET_IDS.map((id) => [id, defaultWidgetLayout()])) as Layout;
}

export function clampOpacity(v: number): number {
  return Number.isFinite(v) ? Math.min(1, Math.max(MIN_OPACITY, v)) : defaultWidgetLayout().opacity;
}

/**
 * Keeps a widget of `size` fully inside `viewport` with `margin` px to spare.
 * A widget larger than the viewport is pinned to the top-left margin.
 */
export function clampPosition(
  pos: Point,
  size: { w: number; h: number },
  viewport: { w: number; h: number },
  margin = EDGE_MARGIN,
): Point {
  const maxX = Math.max(margin, viewport.w - size.w - margin);
  const maxY = Math.max(margin, viewport.h - size.h - margin);
  return {
    x: Math.round(Math.min(maxX, Math.max(margin, pos.x))),
    y: Math.round(Math.min(maxY, Math.max(margin, pos.y))),
  };
}

/** Arrow-key step for moving a focused widget; Shift multiplies it. */
export const KEY_STEP_PX = 10;
export const KEY_STEP_LARGE_PX = 50;

const KEY_DIRECTION: Record<string, Point> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};

/** New clamped position for an arrow key, or null if `key` is not an arrow key. */
export function nudgePosition(
  pos: Point,
  key: string,
  large: boolean,
  size: { w: number; h: number },
  viewport: { w: number; h: number },
): Point | null {
  const d = KEY_DIRECTION[key];
  if (!d) return null;
  const step = large ? KEY_STEP_LARGE_PX : KEY_STEP_PX;
  return clampPosition({ x: pos.x + d.x * step, y: pos.y + d.y * step }, size, viewport);
}

function isNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

/** Turns any persisted value into a valid Layout: unknown widgets dropped, missing ones defaulted. */
export function sanitizeLayout(raw: unknown): Layout {
  const src = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const out = defaultLayout();
  for (const id of WIDGET_IDS) {
    const w = src[id];
    if (!w || typeof w !== 'object') continue;
    const o = w as Record<string, unknown>;
    const p = o.pos as Record<string, unknown> | null | undefined;
    out[id] = {
      pos: p && isNum(p.x) && isNum(p.y) ? { x: p.x, y: p.y } : null,
      visible: typeof o.visible === 'boolean' ? o.visible : true,
      compact: typeof o.compact === 'boolean' ? o.compact : false,
      opacity: isNum(o.opacity) ? clampOpacity(o.opacity) : defaultWidgetLayout().opacity,
    };
  }
  return out;
}
