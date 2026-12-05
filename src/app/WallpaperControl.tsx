import { useEffect, useState } from 'react';
import { isTauri } from '../platform/windowVisibility';

type State = 'unknown' | 'on' | 'off' | 'busy' | 'unavailable';

/** Toolbar switch for the native live wallpaper host (desktop app only). */
export function WallpaperControl() {
  const [state, setState] = useState<State>(isTauri() ? 'unknown' : 'unavailable');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isTauri()) return;
    let live = true;
    void import('@tauri-apps/api/core')
      .then(({ invoke }) => invoke<boolean>('wallpaper_status'))
      .then((on) => live && setState(on ? 'on' : 'off'))
      .catch(() => live && setState('off'));
    return () => {
      live = false;
    };
  }, []);

  const toggle = async () => {
    const enable = state !== 'on';
    setState('busy');
    setError(null);
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke(enable ? 'wallpaper_enable' : 'wallpaper_disable');
      setState(enable ? 'on' : 'off');
    } catch (e) {
      setError(String(e));
      // A command can fail after acting (e.g. disable closes the window, then cannot save),
      // so show what the host actually has, not the state before the click.
      let on = !enable;
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        on = await invoke<boolean>('wallpaper_status');
      } catch {
        // Status unknown: assume the change did not happen, so the button stays usable.
      }
      setState(on ? 'on' : 'off');
    }
  };

  if (state === 'unavailable') {
    return <span className="text-[12px] text-ink-faint">Live wallpaper: desktop app only</span>;
  }
  return (
    <div className="flex items-center gap-3">
      <span role="status" className={`text-[12px] ${state === 'on' ? 'text-live' : 'text-ink-muted'}`}>
        {state === 'on' ? 'Wallpaper on' : state === 'busy' ? 'Applying…' : 'Wallpaper off'}
      </span>
      {error && (
        <span role="alert" title={error} className="text-[12px] text-accent">
          Last change failed
        </span>
      )}
      <button
        type="button"
        onClick={() => void toggle()}
        disabled={state === 'busy' || state === 'unknown'}
        title={error ?? undefined}
        className="rounded-lg border border-line-strong bg-surface-raised px-3 py-1.5 text-[12.5px] text-ink hover:border-ink-faint disabled:opacity-50"
      >
        {state === 'on' ? 'Turn off wallpaper' : 'Apply live wallpaper'}
      </button>
    </div>
  );
}
