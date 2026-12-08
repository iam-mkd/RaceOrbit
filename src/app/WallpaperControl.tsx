import { useEffect, useState } from 'react';
import { isTauri } from '../platform/windowVisibility';

/** 'unread': the host's status could not be read, so both actions are offered. */
type State = 'unknown' | 'unread' | 'on' | 'off' | 'busy' | 'unavailable';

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
      .catch(() => live && setState('unread'));
    return () => {
      live = false;
    };
  }, []);

  const apply = async (enable: boolean) => {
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
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        setState((await invoke<boolean>('wallpaper_status')) ? 'on' : 'off');
      } catch {
        setState('unread');
      }
    }
  };

  if (state === 'unavailable') {
    return <span className="text-[12px] text-ink-faint">Live wallpaper: desktop app only</span>;
  }
  return (
    <div className="flex items-center gap-3">
      <span role="status" className={`text-[12px] ${state === 'on' ? 'text-live' : 'text-ink-muted'}`}>
        {state === 'on' ? 'Wallpaper on' : state === 'busy' ? 'Applying…' : state === 'unread' ? 'Wallpaper status unknown' : 'Wallpaper off'}
      </span>
      {error && (
        <span role="alert" title={error} className="text-[12px] text-accent">
          Last change failed
        </span>
      )}
      {(state === 'unread' ? [true, false] : [state !== 'on']).map((enable) => (
        <button
          key={String(enable)}
          type="button"
          onClick={() => void apply(enable)}
          disabled={state === 'busy' || state === 'unknown'}
          title={error ?? undefined}
          className="rounded-lg border border-line-strong bg-surface-raised px-3 py-1.5 text-[12.5px] text-ink transition-[border-color,transform] duration-150 ease-out-strong hover:border-ink-faint active:scale-[0.97] disabled:opacity-50"
        >
          {enable ? 'Apply live wallpaper' : 'Turn off wallpaper'}
        </button>
      ))}
    </div>
  );
}
