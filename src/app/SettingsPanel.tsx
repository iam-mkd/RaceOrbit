import { useEffect, type ReactNode } from 'react';
import { QUALITY_LEVELS } from '../globe/quality';
import { useSettings, type Settings } from '../state/settingsStore';
import { MIN_OPACITY, WIDGET_IDS, WIDGET_LABEL } from '../widgets/layout';
import { useLayout } from '../widgets/layoutStore';

type BoolKey = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings];

const TOGGLES: { key: BoolKey; label: string; hint?: string }[] = [
  { key: 'showClouds', label: 'Clouds' },
  { key: 'animationEnabled', label: 'Ambient animation', hint: 'Off renders only on input' },
  { key: 'halfRefresh', label: 'Half frame rate', hint: 'Idle frames on every 2nd refresh' },
  { key: 'reducedMotion', label: 'Reduced motion', hint: 'Short glides, no inertia' },
  { key: 'showPerfOverlay', label: 'Performance overlay', hint: 'Ctrl+Shift+P' },
];

/** The demo timing tower is not shown with the official calendar (no session data yet). */
const SHOWN_WIDGETS = WIDGET_IDS.filter((id) => id !== 'timing');

/** Globe settings and per-widget layout controls. Esc closes. */
export function SettingsPanel({ onClose }: { onClose: () => void }) {
  const settings = useSettings();
  const widgets = useLayout((s) => s.widgets);
  const layout = useLayout.getState();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <section
      aria-label="Settings"
      className="absolute left-7 top-16 z-10 w-[340px] rounded-panel border border-line bg-surface px-5 py-4 text-[13px] shadow-panel"
    >
      <header className="flex items-center justify-between">
        <h2 className="font-display text-[15px] font-semibold text-ink">Settings</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close settings"
          className="-mr-1 rounded-md px-2 py-1 text-[16px] leading-none text-ink-faint hover:bg-surface-raised hover:text-ink"
        >
          ×
        </button>
      </header>

      <Group title="Globe">
        <Row label="Quality">
          <div className="flex gap-1" role="radiogroup" aria-label="Globe quality">
            {QUALITY_LEVELS.map((q) => (
              <button
                key={q}
                type="button"
                role="radio"
                aria-checked={settings.quality === q}
                onClick={() => settings.set('quality', q)}
                className={`rounded-md px-2 py-0.5 capitalize ${
                  settings.quality === q ? 'bg-ink/15 text-ink' : 'text-ink-faint hover:bg-ink/5 hover:text-ink-muted'
                }`}
              >
                {q}
              </button>
            ))}
          </div>
        </Row>
        {TOGGLES.map((t) => (
          <Row key={t.key} label={t.label} hint={t.hint}>
            <input
              type="checkbox"
              aria-label={t.label}
              checked={settings[t.key]}
              onChange={(e) => settings.set(t.key, e.target.checked)}
              className="h-4 w-4 accent-accent"
            />
          </Row>
        ))}
      </Group>

      <Group title="Widgets">
        <div className="grid grid-cols-[1fr_auto_auto_5.5rem] items-center gap-x-3 gap-y-1.5">
          <span />
          <span className="text-[10px] uppercase tracking-[0.12em] text-ink-faint">Show</span>
          <span className="text-[10px] uppercase tracking-[0.12em] text-ink-faint">Compact</span>
          <span className="text-[10px] uppercase tracking-[0.12em] text-ink-faint">Opacity</span>
          {SHOWN_WIDGETS.map((id) => {
            const w = widgets[id];
            const name = WIDGET_LABEL[id];
            return (
              <WidgetRow key={id} name={name}>
                <input
                  type="checkbox"
                  aria-label={`Show ${name}`}
                  checked={w.visible}
                  onChange={(e) => layout.setVisible(id, e.target.checked)}
                  className="h-4 w-4 justify-self-center accent-accent"
                />
                <input
                  type="checkbox"
                  aria-label={`Compact ${name}`}
                  checked={w.compact}
                  onChange={(e) => layout.setCompact(id, e.target.checked)}
                  className="h-4 w-4 justify-self-center accent-accent"
                />
                <input
                  type="range"
                  aria-label={`${name} opacity`}
                  min={MIN_OPACITY}
                  max={1}
                  step={0.05}
                  value={w.opacity}
                  onChange={(e) => layout.setOpacity(id, Number(e.target.value))}
                  className="w-full accent-accent"
                />
              </WidgetRow>
            );
          })}
        </div>
        <p className="mt-2 text-[11px] text-ink-faint">Drag a widget by its header (the countdown by its body).</p>
      </Group>

      <div className="mt-4 flex justify-end gap-2">
        <TextButton onClick={layout.resetLayout}>Reset layout</TextButton>
        <TextButton onClick={settings.reset}>Reset settings</TextButton>
      </div>
    </section>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mt-4">
      <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">{title}</h3>
      <div className="space-y-1.5">{children}</div>
    </div>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-ink">
        {label}
        {hint && <span className="ml-2 text-[11px] text-ink-faint">{hint}</span>}
      </span>
      {children}
    </div>
  );
}

function WidgetRow({ name, children }: { name: string; children: ReactNode }) {
  return (
    <>
      <span className="text-ink">{name}</span>
      {children}
    </>
  );
}

function TextButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-md border border-line-strong px-2.5 py-1 text-[12px] text-ink-muted hover:bg-surface-raised hover:text-ink"
    >
      {children}
    </button>
  );
}
