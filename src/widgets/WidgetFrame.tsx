import { Minus, Plus, X } from 'lucide-react';
import {
  useLayoutEffect,
  useRef,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { clampPosition, nudgePosition, type Point, type WidgetId } from './layout';
import { useLayout } from './layoutStore';

const DRAG_THRESHOLD_PX = 3;
const MOVE_HINT = 'Drag to move, or focus and use the arrow keys (Shift: larger steps)';

interface Props {
  id: WidgetId;
  /** Accessible name; also the header title for panels. */
  title: string;
  /** Small right-aligned label in the header, e.g. "Fictional". */
  meta?: ReactNode;
  /** Tailwind position classes used while the widget has no saved position ("relative" to sit in a Home column). */
  anchorClassName: string;
  /** Size and padding classes. */
  className?: string;
  /** "pill": the whole widget is the drag handle and it has no header buttons. */
  variant?: 'panel' | 'pill';
  role?: string;
  /** Replaces the default "hide widget" action of the header × (e.g. close the circuit card). */
  onClose?: () => void;
  closeLabel?: string;
  children: ReactNode;
}

/**
 * Draggable, hideable, compact/expanded widget shell with adjustable background
 * opacity. Dragging writes `left/top` to the DOM directly and commits to the
 * layout store once on release, so moving a widget never re-renders React.
 * The drag handle is focusable; arrow keys move the widget (one commit per key).
 */
export function WidgetFrame({
  id,
  title,
  meta,
  anchorClassName,
  className = '',
  variant = 'panel',
  role,
  onClose,
  closeLabel,
  children,
}: Props) {
  const { pos, visible, compact, opacity } = useLayout((s) => s.widgets[id]);
  const setPos = useLayout((s) => s.setPos);
  const setVisible = useLayout((s) => s.setVisible);
  const setCompact = useLayout((s) => s.setCompact);
  const ref = useRef<HTMLElement>(null);
  const drag = useRef<{ dx: number; dy: number; startX: number; startY: number; moved: boolean; last: Point } | null>(null);

  // Apply the saved position, re-clamped whenever the window or the widget resizes.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!pos) {
      el.style.left = el.style.top = el.style.right = el.style.bottom = el.style.transform = '';
      return;
    }
    const apply = () => {
      if (drag.current) return;
      const c = clampPosition(pos, { w: el.offsetWidth, h: el.offsetHeight }, area(el));
      writePosition(el, c);
    };
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    window.addEventListener('resize', apply);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', apply);
    };
  }, [pos, visible]);

  if (!visible) return null;

  const onPointerDown = (e: ReactPointerEvent<HTMLElement>) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('button, a, input')) return;
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const a = area(el);
    drag.current = { dx: e.clientX - r.left + a.x, dy: e.clientY - r.top + a.y, startX: e.clientX, startY: e.clientY, moved: false, last: { x: r.left - a.x, y: r.top - a.y } };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    const d = drag.current;
    const el = ref.current;
    if (!d || !el) return;
    if (!d.moved && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < DRAG_THRESHOLD_PX) return;
    d.moved = true;
    d.last = clampPosition(
      { x: e.clientX - d.dx, y: e.clientY - d.dy },
      { w: el.offsetWidth, h: el.offsetHeight },
      area(el),
    );
    writePosition(el, d.last);
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLElement>) => {
    const d = drag.current;
    drag.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    if (d?.moved) setPos(id, d.last);
  };
  const onKeyDown = (e: ReactKeyboardEvent<HTMLElement>) => {
    const el = ref.current;
    // Keys pressed on the header's buttons are theirs.
    if (!el || e.target !== e.currentTarget || e.altKey || e.ctrlKey || e.metaKey) return;
    const r = el.getBoundingClientRect();
    const a = area(el);
    const next = nudgePosition(
      { x: r.left - a.x, y: r.top - a.y },
      e.key,
      e.shiftKey,
      { w: el.offsetWidth, h: el.offsetHeight },
      a,
    );
    if (!next) return;
    e.preventDefault();
    writePosition(el, next);
    setPos(id, next);
  };
  const dragHandlers = { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp, onKeyDown, tabIndex: 0 };

  const background = { backgroundColor: `color-mix(in srgb, var(--color-surface) ${Math.round(opacity * 100)}%, transparent)` };

  if (variant === 'pill') {
    return (
      <section
        ref={ref}
        role={role}
        aria-label={title}
        style={background}
        title={MOVE_HINT}
        aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight"
        className={`pointer-events-auto cursor-grab touch-none select-none rounded-full border border-line shadow-panel active:cursor-grabbing ${pos ? 'absolute' : anchorClassName} ${className}`}
        {...dragHandlers}
      >
        {children}
      </section>
    );
  }

  return (
    <section
      ref={ref}
      role={role}
      aria-label={title}
      style={background}
      className={`pointer-events-auto shrink-0 rounded-panel border border-line shadow-panel ${pos ? 'absolute' : anchorClassName} ${className}`}
    >
      <header
        className="flex cursor-grab touch-none select-none items-center justify-between gap-2 active:cursor-grabbing"
        title={MOVE_HINT}
        aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight"
        {...dragHandlers}
      >
        <h2 className="truncate text-[13px] font-semibold text-ink">{title}</h2>
        <div className="flex items-center gap-1.5">
          {meta && <span className="text-[12px] text-ink-faint">{meta}</span>}
          <FrameButton
            label={compact ? `Expand ${title}` : `Compact ${title}`}
            onClick={() => setCompact(id, !compact)}
          >
            {compact ? <Plus /> : <Minus />}
          </FrameButton>
          <FrameButton label={closeLabel ?? `Hide ${title}`} onClick={onClose ?? (() => setVisible(id, false))}>
            <X />
          </FrameButton>
        </div>
      </header>
      {children}
    </section>
  );
}

function FrameButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="grid h-6 w-6 place-items-center rounded-md text-ink-faint transition-[color,background-color,transform] duration-150 ease-out-strong hover:bg-surface-raised hover:text-ink active:scale-[0.94] [&_svg]:size-3.5 [&_svg]:stroke-2"
    >
      {children}
    </button>
  );
}

/** The positioned ancestor widgets move within (the globe area beside the suite sidebar). */
function area(el: HTMLElement): { x: number; y: number; w: number; h: number } {
  const parent = el.offsetParent;
  if (!parent) return { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight };
  const r = parent.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
}

function writePosition(el: HTMLElement, p: Point): void {
  el.style.left = `${p.x}px`;
  el.style.top = `${p.y}px`;
  el.style.right = el.style.bottom = 'auto';
  el.style.transform = 'none';
}
