import { X } from 'lucide-react';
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
      className="absolute left-5 top-5 z-10 max-h-[calc(100%-40px)] w-[340px] overflow-y-auto rounded-panel border border-line bg-surface px-5 py-4 text-[13px] shadow-panel"
    >
      <header className="flex items-center justify-between">
        <h2 className="font-display text-[15px] font-semibold text-ink">Settings</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close settings"
          className="-mr-1 grid h-7 w-7 place-items-center rounded-md text-ink-faint transition-[color,background-color,transform] duration-150 ease-out-strong hover:bg-surface-raised hover:text-ink active:scale-[0.94]"
        >
          <X aria-hidden className="size-4" />
        </button>
      </header>

      <Group title="Globe">
        <Row label="Quality">
          <div className="flex rounded-md border border-line-strong p-0.5" role="radiogroup" aria-label="Globe quality">
            {QUALITY_LEVELS.map((q) => (
              <button
                key={q}
                type="button"
                role="radio"
                aria-checked={settings.quality === q}
                onClick={() => settings.set('quality', q)}
                className="rounded px-2 py-0.5 capitalize text-ink-muted transition-colors duration-150 ease-out-strong hover:text-ink aria-checked:flood aria-checked:flood-edge aria-checked:bg-surface-raised aria-checked:text-ink"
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
              className="checkbox"
            />
          </Row>
        ))}
      </Group>

      <Group title="Widgets">
        <div className="grid grid-cols-[1fr_auto_auto_5.5rem] items-center gap-x-3 gap-y-1.5">
          <span />
          <span className="text-[12px] text-ink-faint">Show</span>
          <span className="text-[12px] text-ink-faint">Compact</span>
          <span className="justify-self-center text-[12px] text-ink-faint">Opacity</span>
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
                  className="checkbox justify-self-center"
                />
                <input
                  type="checkbox"
                  aria-label={`Compact ${name}`}
                  checked={w.compact}
                  onChange={(e) => layout.setCompact(id, e.target.checked)}
                  className="checkbox justify-self-center"
                />
                <input
                  type="range"
                  aria-label={`${name} opacity`}
                  min={MIN_OPACITY}
                  max={1}
                  step={0.05}
                  value={w.opacity}
                  onChange={(e) => layout.setOpacity(id, Number(e.target.value))}
                  className="w-full accent-ink"
                />
              </WidgetRow>
            );
          })}
        </div>
        <p className="mt-2 text-[12px] text-ink-faint">Drag a widget by its header to move it.</p>
      </Group>

      <div className="mt-4 flex justify-end gap-2">
        <TextButton onClick={layout.resetLayout}>Reset layout</TextButton>
        <TextButton onClick={settings.reset}>Reset settings</TextButton>
      </div>

      {/* Jolpica's licence asks for credit where its data is shown; the README carries the full list. */}
      <p className="mt-4 border-t border-line pt-3 text-[12px] leading-snug text-ink-faint">
        Data: standings and results from Jolpica-F1 (CC BY-NC-SA 4.0); race data and replays from OpenF1; news from
        Autosport; Earth imagery from NASA.
      </p>
    </section>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mt-4">
      <h3 className="mb-2 text-[12px] font-semibold text-ink-muted">{title}</h3>
      <div className="space-y-2.5">{children}</div>
    </div>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-ink">
        {label}
        {hint && <span className="block text-[12px] text-ink-faint">{hint}</span>}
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
      className="rounded-md border border-line-strong px-2.5 py-1 text-[12px] text-ink-muted transition-[color,background-color,transform] duration-150 ease-out-strong hover:bg-surface-raised hover:text-ink active:scale-[0.97]"
    >
      {children}
    </button>
  );
}
